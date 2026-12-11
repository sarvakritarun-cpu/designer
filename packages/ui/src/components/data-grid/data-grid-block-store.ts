// The windowed grid's data side: the `DataGridBlockSource` contract, and a store that
// implements it over a screen's snapshot reader with fixed blocks and an LRU cache.

/** Rows per block. M7-S01 did not run (D-6); T23's measurement may tune it. */
export const DATA_GRID_BLOCK_SIZE = 200

/** Blocks kept in memory; the least recently used beyond this are dropped. */
export const DATA_GRID_RETAINED_BLOCKS = 20

/** The fixed dense row height in px: `py-1.5` cells around a 20 px `text-sm` line. */
export const DATA_GRID_DENSE_ROW_HEIGHT = 32

/** First wait before a failed block is fetched again; it doubles per failure. */
export const DATA_GRID_BLOCK_RETRY_DELAY = 1_000

/** Longest wait between attempts at one failed block. */
const MAX_RETRY_DELAY = 30_000

/** Failures of one block retried on a timer; after these, only `ensureRange` or `retry` refetch. */
const AUTO_RETRIES = 3

/** One opened snapshot: its total and an identity that changes on every reopen. */
export interface DataGridBlockSnapshot {
	rowCount: number
	version: string | number
}

/** A reader may refuse a snapshot, e.g. `too-many-rows`; the grid then asks for a filter. */
export interface DataGridBlockRefusal {
	refused: string
}

export type DataGridBlockOpenResult = DataGridBlockSnapshot | DataGridBlockRefusal

export interface DataGridBlockRequest {
	snapshot: DataGridBlockSnapshot
	blockIndex: number
	/** Zero-based index of the block's first row. */
	offset: number
	limit: number
	signal: AbortSignal
}

/** What a screen implements over its reader (`pages.snapshot.open` + `pages.rows`). */
export interface DataGridBlockLoader<TRow> {
	open: (context: { signal: AbortSignal }) => Promise<DataGridBlockOpenResult>
	fetchBlock: (request: DataGridBlockRequest) => Promise<readonly TRow[]>
	/** Called once per opened snapshot, after its last block fetch has settled. */
	close?: (snapshot: DataGridBlockSnapshot) => void
	/**
	 * Adds the rows that match now after the snapshot's last row and answers the new total;
	 * rows already listed keep their index. Without it, `update` only re-reads rows.
	 */
	extend?: (
		snapshot: DataGridBlockSnapshot,
		context: { signal: AbortSignal }
	) => Promise<{ rowCount: number }>
	/** Stable across snapshots (`url_id`), so refresh can find a row again. */
	getRowKey: (row: TRow) => string
}

export type DataGridBlockSourceStatus = 'opening' | 'ready' | 'refused' | 'error'

export interface DataGridBlockSourceState {
	status: DataGridBlockSourceStatus
	rowCount: number
	/** The snapshot's version; changes when a refresh swaps in a new snapshot. */
	version: string | number | null
	/** Newer data exists than the snapshot shown: the grid refreshes itself, keeping its place. */
	stale: boolean
	/** Bumps whenever a block arrives or is dropped, so readers re-render. */
	revision: number
	refusal?: string
	/** The open's error (`status: 'error'`), or the last block error while a block is failing. */
	error?: unknown
}

/** A row to find again after a refresh: its key and the index it had. */
export interface DataGridBlockAnchor {
	key: string
	index: number
}

/** The contract the windowed grid reads. `createDataGridBlockStore` is one implementation. */
export interface DataGridBlockSource<TRow> {
	getState: () => DataGridBlockSourceState
	subscribe: (listener: () => void) => () => void
	/** The row at `index`, or `undefined` while its block is not loaded. */
	getRow: (index: number) => TRow | undefined
	/** Loads the blocks covering `[start, end)`, retrying failed ones after a backoff. */
	ensureRange: (start: number, end: number) => void
	getRowKey: (row: TRow) => string
	/** Asks for a refresh: the grid runs `refresh` itself, anchored on the rows in view. */
	markStale: () => void
	/**
	 * Reopens the snapshot and answers each anchor's new index, or `undefined` if gone.
	 * Resolves `null` when a later refresh or dispose superseded it; rejects if the open fails.
	 */
	refresh: (
		anchors?: readonly DataGridBlockAnchor[]
	) => Promise<(number | undefined)[] | null>
	/** Reopens after an open error, or refetches failed blocks now, skipping the backoff. */
	retry: () => void
}

export interface DataGridBlockStoreOptions {
	blockSize?: number
	retainedBlocks?: number
	/** First retry delay in ms for a failed block (`DATA_GRID_BLOCK_RETRY_DELAY`). */
	retryDelay?: number
}

export interface DataGridBlockStore<TRow> extends DataGridBlockSource<TRow> {
	/** The block indices in memory, least recently used first (tests and diagnostics). */
	getLoadedBlocks: () => number[]
	/** Drops every loaded block and refetches the visible range from the same snapshot,
	 * e.g. when the projected columns change. */
	reloadBlocks: () => void
	/**
	 * Shows newer values without moving a row: re-reads the loaded rows of the same snapshot,
	 * each block swapping in when it arrives, and appends the rows `extend` finds. Rejects if
	 * `extend` fails; the rows on screen stay.
	 */
	update: () => Promise<void>
	dispose: () => void
}

interface BlockFailure {
	attempts: number
	retryAt: number
}

function isRefusal(result: DataGridBlockOpenResult): result is DataGridBlockRefusal {
	return 'refused' in result
}

/**
 * Opens on creation. Each block fetch belongs to the snapshot it was issued against,
 * and its rows land only while that snapshot is current. A refresh keeps the old rows
 * on screen until the new snapshot's anchor blocks are in, and fetches nothing from
 * the old snapshot meanwhile.
 */
export function createDataGridBlockStore<TRow>(
	loader: DataGridBlockLoader<TRow>,
	options: DataGridBlockStoreOptions = {}
): DataGridBlockStore<TRow> {
	const blockSize = Math.max(1, options.blockSize ?? DATA_GRID_BLOCK_SIZE)
	const retainedBlocks = Math.max(1, options.retainedBlocks ?? DATA_GRID_RETAINED_BLOCKS)
	const retryDelay = Math.max(0, options.retryDelay ?? DATA_GRID_BLOCK_RETRY_DELAY)
	const listeners = new Set<() => void>()

	let state: DataGridBlockSourceState = {
		status: 'opening',
		rowCount: 0,
		version: null,
		stale: false,
		revision: 0
	}
	let snapshot: DataGridBlockSnapshot | null = null
	// Map order is the LRU order: oldest first.
	let blocks = new Map<number, readonly TRow[]>()
	let inFlight = new Map<number, AbortController>()
	let failures = new Map<number, BlockFailure>()
	let retryTimer: ReturnType<typeof setTimeout> | null = null
	let generation = 0
	// Bumps when loaded rows are dropped, so a fetch issued before lands nowhere.
	let blockEpoch = 0
	let refreshing = false
	// Loaded blocks holding values older than the last `update`; re-read when next in range.
	let outdated = new Set<number>()
	let updateController: AbortController | null = null
	let openController: AbortController | null = null
	let lastRange: [number, number] = [0, 0]
	let disposed = false
	// Fetches still running per snapshot, and the replaced snapshots waiting on them to close.
	const pendingFetches = new Map<DataGridBlockSnapshot, number>()
	const retired = new Set<DataGridBlockSnapshot>()

	const setState = (patch: Partial<DataGridBlockSourceState>) => {
		state = { ...state, ...patch }
		for (const listener of listeners) listener()
	}

	const retire = (target: DataGridBlockSnapshot) => {
		if (pendingFetches.has(target)) retired.add(target)
		else loader.close?.(target)
	}

	const blockRange = (start: number, end: number): number[] => {
		const first = Math.floor(Math.max(0, start) / blockSize)
		const last = Math.floor((Math.max(start, end) - 1) / blockSize)
		const indices: number[] = []
		for (let index = first; index <= last; index++) indices.push(index)
		return indices
	}

	const evict = () => {
		if (blocks.size <= retainedBlocks) return
		const keep = new Set(blockRange(lastRange[0], lastRange[1]))
		for (const blockIndex of [...blocks.keys()]) {
			if (blocks.size <= retainedBlocks) break
			if (keep.has(blockIndex)) continue
			blocks.delete(blockIndex)
		}
	}

	const fetchInto = async (
		target: DataGridBlockSnapshot,
		blockIndex: number,
		controllers: Map<number, AbortController>,
		controller = new AbortController()
	): Promise<readonly TRow[]> => {
		controllers.set(blockIndex, controller)
		pendingFetches.set(target, (pendingFetches.get(target) ?? 0) + 1)
		const offset = blockIndex * blockSize
		try {
			return await loader.fetchBlock({
				snapshot: target,
				blockIndex,
				offset,
				limit: Math.max(0, Math.min(blockSize, target.rowCount - offset)),
				signal: controller.signal
			})
		} finally {
			if (controllers.get(blockIndex) === controller) controllers.delete(blockIndex)
			const remaining = (pendingFetches.get(target) ?? 1) - 1
			if (remaining > 0) pendingFetches.set(target, remaining)
			else {
				pendingFetches.delete(target)
				if (retired.delete(target)) loader.close?.(target)
			}
		}
	}

	const scheduleRetry = (delay: number) => {
		if (retryTimer !== null) return
		retryTimer = setTimeout(() => {
			retryTimer = null
			ensureRange(lastRange[0], lastRange[1])
		}, delay)
	}

	const loadBlock = (target: DataGridBlockSnapshot, blockIndex: number) => {
		const controller = new AbortController()
		const epoch = blockEpoch
		fetchInto(target, blockIndex, inFlight, controller).then(
			(rows) => {
				if (disposed || target !== snapshot || epoch !== blockEpoch) return
				blocks.set(blockIndex, rows)
				failures.delete(blockIndex)
				evict()
				setState({
					revision: state.revision + 1,
					...(failures.size === 0 && state.error !== undefined && { error: undefined })
				})
				// An `update` landed while this read ran: read the block again.
				if (outdated.has(blockIndex)) ensureRange(lastRange[0], lastRange[1])
			},
			(error: unknown) => {
				if (disposed || target !== snapshot || controller.signal.aborted) return
				const attempts = (failures.get(blockIndex)?.attempts ?? 0) + 1
				const delay = Math.min(retryDelay * 2 ** (attempts - 1), MAX_RETRY_DELAY)
				failures.set(blockIndex, { attempts, retryAt: Date.now() + delay })
				if (attempts <= AUTO_RETRIES) scheduleRetry(delay)
				setState({ error, revision: state.revision + 1 })
			}
		)
	}

	const ensureRange = (start: number, end: number) => {
		lastRange = [start, end]
		if (!snapshot || state.status !== 'ready') return
		const clampedEnd = Math.min(end, snapshot.rowCount)
		if (clampedEnd <= start) return
		const now = Date.now()
		for (const blockIndex of blockRange(start, clampedEnd)) {
			const rows = blocks.get(blockIndex)
			if (rows) {
				blocks.delete(blockIndex)
				blocks.set(blockIndex, rows)
				// Its rows stay on screen until the newer ones arrive.
				if (!outdated.has(blockIndex)) continue
			}
			// A snapshot being replaced gets no new fetches; the swap re-runs this range.
			if (refreshing || inFlight.has(blockIndex)) continue
			const failure = failures.get(blockIndex)
			if (failure && now < failure.retryAt) continue
			outdated.delete(blockIndex)
			loadBlock(snapshot, blockIndex)
		}
	}

	const abortAll = () => {
		for (const controller of inFlight.values()) controller.abort()
		inFlight = new Map()
		updateController?.abort()
		updateController = null
		outdated = new Set()
	}

	const resetFailures = () => {
		failures = new Map()
		if (retryTimer !== null) clearTimeout(retryTimer)
		retryTimer = null
	}

	const openSnapshot = async (): Promise<DataGridBlockOpenResult | undefined> => {
		openController?.abort()
		const controller = new AbortController()
		openController = controller
		try {
			const result = await loader.open({ signal: controller.signal })
			if (!controller.signal.aborted && !disposed) return result
			// Superseded after the reader opened it: nobody else will close it.
			if (!isRefusal(result)) loader.close?.(result)
			return undefined
		} finally {
			if (openController === controller) openController = null
		}
	}

	const applyOpen = (result: DataGridBlockOpenResult) => {
		if (snapshot) retire(snapshot)
		resetFailures()
		if (isRefusal(result)) {
			snapshot = null
			setState({
				status: 'refused',
				rowCount: 0,
				version: null,
				stale: false,
				refusal: result.refused,
				error: undefined,
				revision: state.revision + 1
			})
			return
		}
		snapshot = result
		setState({
			status: 'ready',
			rowCount: result.rowCount,
			version: result.version,
			stale: false,
			refusal: undefined,
			error: undefined,
			revision: state.revision + 1
		})
	}

	const initialOpen = async () => {
		const owner = generation
		try {
			const result = await openSnapshot()
			if (!result) return
			if (owner !== generation) {
				if (!isRefusal(result)) loader.close?.(result)
				return
			}
			applyOpen(result)
			ensureRange(lastRange[0], lastRange[1])
		} catch (error) {
			if (!disposed && owner === generation) setState({ status: 'error', error })
		}
	}

	const findAnchors = (
		next: DataGridBlockSnapshot,
		nextBlocks: Map<number, readonly TRow[]>,
		anchors: readonly DataGridBlockAnchor[]
	): (number | undefined)[] =>
		anchors.map((anchor) => {
			const home = Math.floor(anchor.index / blockSize)
			// Nearest block first, so a duplicate key resolves to the closest copy.
			for (const blockIndex of [home, home - 1, home + 1]) {
				const rows = nextBlocks.get(blockIndex)
				if (!rows) continue
				const position = rows.findIndex((row) => loader.getRowKey(row) === anchor.key)
				if (position >= 0) {
					const index = blockIndex * blockSize + position
					return index < next.rowCount ? index : undefined
				}
			}
			return undefined
		})

	const refresh = async (
		anchors: readonly DataGridBlockAnchor[] = []
	): Promise<(number | undefined)[] | null> => {
		if (disposed) return null
		generation += 1
		const owner = generation
		refreshing = true
		abortAll()
		resetFailures()
		let result: DataGridBlockOpenResult | undefined
		try {
			result = await openSnapshot()
		} catch (error) {
			if (owner !== generation) return null
			// The old snapshot stays on screen, still stale, so Refresh can be tried again.
			refreshing = false
			// With nothing on screen, the error state's Retry takes over; otherwise the caller shows it.
			if (!snapshot && state.status === 'opening') setState({ status: 'error', error })
			ensureRange(lastRange[0], lastRange[1])
			throw error
		}
		if (!result) return null
		if (owner !== generation) {
			if (!isRefusal(result)) retire(result)
			return null
		}
		if (isRefusal(result)) {
			refreshing = false
			blocks = new Map()
			applyOpen(result)
			return anchors.map((): undefined => undefined)
		}

		// Prefetch around each anchor in the new snapshot before swapping it in.
		const wanted = new Set<number>()
		const lastBlock = Math.max(0, Math.ceil(result.rowCount / blockSize) - 1)
		for (const anchor of anchors) {
			const home = Math.floor(anchor.index / blockSize)
			for (const blockIndex of [home - 1, home, home + 1])
				if (blockIndex >= 0 && blockIndex <= lastBlock) wanted.add(blockIndex)
		}
		const nextBlocks = new Map<number, readonly TRow[]>()
		const epoch = blockEpoch
		const controllers = new Map<number, AbortController>()
		inFlight = controllers
		const next = result
		await Promise.all(
			[...wanted].map(async (blockIndex) => {
				try {
					nextBlocks.set(blockIndex, await fetchInto(next, blockIndex, controllers))
				} catch {
					// A missing neighbour only narrows the search; the grid loads it later.
				}
			})
		)
		if (disposed || owner !== generation) {
			retire(next)
			return null
		}

		refreshing = false
		// Blocks reloaded meanwhile: the prefetched rows are the old shape.
		blocks = epoch === blockEpoch ? nextBlocks : new Map()
		applyOpen(next)
		evict()
		const found = findAnchors(next, nextBlocks, anchors)
		ensureRange(lastRange[0], lastRange[1])
		return found
	}

	const update = async (): Promise<void> => {
		if (disposed || refreshing || !snapshot || state.status !== 'ready') return
		const target = snapshot
		if (loader.extend) {
			updateController?.abort()
			const controller = new AbortController()
			updateController = controller
			let extended: { rowCount: number }
			try {
				extended = await loader.extend(target, { signal: controller.signal })
			} finally {
				if (updateController === controller) updateController = null
			}
			// A refresh, reload or dispose took over while the reader answered.
			if (disposed || controller.signal.aborted || target !== snapshot) return
			if (extended.rowCount !== target.rowCount) {
				// The last block was read short of the new total.
				if (target.rowCount % blockSize !== 0)
					outdated.add(Math.floor(target.rowCount / blockSize))
				target.rowCount = extended.rowCount
				setState({ rowCount: extended.rowCount, revision: state.revision + 1 })
			}
		}
		for (const blockIndex of blocks.keys()) outdated.add(blockIndex)
		ensureRange(lastRange[0], lastRange[1])
	}

	const retry = () => {
		if (disposed) return
		if (state.status === 'error') {
			setState({ status: 'opening', error: undefined })
			void initialOpen()
			return
		}
		resetFailures()
		if (state.error !== undefined) setState({ error: undefined })
		ensureRange(lastRange[0], lastRange[1])
	}

	const store: DataGridBlockStore<TRow> = {
		getState: () => state,
		subscribe: (listener) => {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
		getRow: (index) => {
			if (index < 0 || index >= state.rowCount) return undefined
			return blocks.get(Math.floor(index / blockSize))?.[index % blockSize]
		},
		ensureRange,
		getRowKey: loader.getRowKey,
		markStale: () => {
			if (state.status === 'ready' && !state.stale) setState({ stale: true })
		},
		refresh,
		retry,
		update,
		getLoadedBlocks: () => [...blocks.keys()],
		reloadBlocks: () => {
			if (disposed) return
			blockEpoch += 1
			abortAll()
			resetFailures()
			blocks = new Map()
			setState({ error: undefined, revision: state.revision + 1 })
			ensureRange(lastRange[0], lastRange[1])
		},
		dispose: () => {
			if (disposed) return
			disposed = true
			generation += 1
			openController?.abort()
			abortAll()
			resetFailures()
			if (snapshot) retire(snapshot)
			snapshot = null
			blocks = new Map()
			listeners.clear()
		}
	}

	void initialOpen()
	return store
}
