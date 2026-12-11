import {
	type CSSProperties,
	type FocusEvent,
	type KeyboardEvent as ReactKeyboardEvent,
	type ReactNode,
	type UIEvent,
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore
} from 'react'
import { constructRow, flexRender } from '@tanstack/react-table'
import type { Cell, Column, Row, RowData } from '@tanstack/react-table'
import { cn } from '../../lib/cn'
import { Button } from '../button'
import { Skeleton } from '../skeleton'
import {
	type DataGridFeatures,
	type DataGridTableInstance,
	useDataGrid
} from './data-grid'
import {
	DATA_GRID_DENSE_ROW_HEIGHT,
	type DataGridBlockAnchor,
	type DataGridBlockSource
} from './data-grid-block-store'
import {
	DataGridTableBase,
	DataGridTableBody,
	DataGridTableBodyRowCell,
	DataGridTableEmpty,
	DataGridTableFillBodyCell,
	DataGridTableFillHeadCell,
	DataGridTableFoot,
	DataGridTableHead,
	DataGridTableHeadRow,
	DataGridTableHeadRowCell,
	DataGridTableHeadRowCellResize,
	getDataGridTableMergedHeaderGroups,
	getDataGridTableOrderedVisibleColumns,
	getPinningStyles,
	hasDataGridTableRightPinnedColumns,
	useDataGridFillWidth
} from './data-grid-table'

/** Height of the windowed grid's scroll viewport when the caller gives none. */
export const DATA_GRID_WINDOWED_HEIGHT = 480

/** Wait before a failed automatic refresh is tried again; the rows on screen stay meanwhile. */
const DATA_GRID_REFRESH_RETRY_DELAY = 5_000

/** Rows rendered beyond each edge of the viewport. */
export const DATA_GRID_WINDOWED_OVERSCAN = 10

export interface DataGridTableWindowedProps<TData extends RowData> {
	source: DataGridBlockSource<TData>
	height?: number | string
	rowHeight?: number
	overscan?: number
	renderHeader?: boolean
	footerContent?: ReactNode
	'aria-label'?: string
	'aria-labelledby'?: string
	/** Enter or a click on a loaded row. Falls back to the DataGrid's `onRowClick`. */
	onRowActivate?: (row: TData, index: number) => void
	refusalMessage?: ReactNode
	errorMessage?: ReactNode
	/** Shown in the notice while a block keeps failing. */
	blockErrorMessage?: ReactNode
	retryLabel?: string
}

interface ActiveCell {
	index: number
	column: number
}

type WindowedColumn<TData extends RowData> = Column<DataGridFeatures, TData>

/** What every row of one render shares, computed once in the grid. */
interface WindowedRowLayout<TData extends RowData> {
	columns: WindowedColumn<TData>[]
	/** Changes when visibility, order, pinning or size does: memoised rows re-render on it. */
	columnSignature: string
	startCount: number
	className: string
	resizable: boolean
	pinnable: boolean
	hasRightPinnedColumns: boolean
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max)
}

function useViewportHeight(element: HTMLElement | null, fallback: number) {
	const [height, setHeight] = useState(0)
	useLayoutEffect(() => {
		if (!element) return
		const sync = () => setHeight(element.clientHeight)
		sync()
		if (typeof ResizeObserver === 'undefined') return
		const observer = new ResizeObserver(sync)
		observer.observe(element)
		return () => observer.disconnect()
	}, [element])
	// jsdom and a first paint measure 0; a numeric `height` stands in until layout.
	return height > 0 ? height : fallback
}

function WindowedUtilityRow({
	columnCount,
	height,
	children,
	className
}: {
	columnCount: number
	height: number
	children?: ReactNode
	className?: string
}) {
	if (height <= 0 && !children) return null
	return (
		<tr aria-hidden={children ? undefined : true} role={children ? 'row' : undefined}>
			<td
				colSpan={Math.max(columnCount + 1, 1)}
				className={cn('p-0', className)}
				style={children ? undefined : { height, padding: 0 }}>
				{children}
			</td>
		</tr>
	)
}

function cellAttributes(
	column: number,
	activeColumn: number | null
): Record<string, unknown> {
	const isActive = activeColumn === column
	return {
		role: 'gridcell',
		'aria-colindex': column + 1,
		'data-col-index': column,
		tabIndex: isActive ? 0 : -1,
		'data-active-cell': isActive || undefined
	}
}

/** Shallow equality, except `layout`, which is compared by its signature and flags. */
function areWindowedRowPropsEqual<TData extends RowData>(
	prev: WindowedRowProps<TData>,
	next: WindowedRowProps<TData>
) {
	for (const key of Object.keys(next) as (keyof WindowedRowProps<TData>)[]) {
		if (key === 'layout') continue
		if (!Object.is(prev[key], next[key])) return false
	}
	return (
		prev.layout.columnSignature === next.layout.columnSignature &&
		prev.layout.className === next.layout.className &&
		prev.layout.resizable === next.layout.resizable &&
		prev.layout.pinnable === next.layout.pinnable &&
		prev.layout.hasRightPinnedColumns === next.layout.hasRightPinnedColumns
	)
}

interface WindowedRowProps<TData extends RowData> {
	table: DataGridTableInstance<TData>
	/** The consumer's column defs: a new array re-renders rows even with the same ids. */
	columnDefs: unknown
	layout: WindowedRowLayout<TData>
	/** `undefined` renders a skeleton. */
	original: TData | undefined
	rowKey: string
	version: string | number | null
	index: number
	ariaRowIndex: number
	rowHeight: number
	/** The active cell's column when it is in this row. */
	activeColumn: number | null
	rowActive: boolean
	onActivate: (index: number) => void
}

function WindowedRowImpl<TData extends RowData>({
	table,
	layout,
	original,
	rowKey,
	index,
	ariaRowIndex,
	rowHeight,
	activeColumn,
	rowActive,
	onActivate
}: WindowedRowProps<TData>) {
	const { resizable, hasRightPinnedColumns } = layout
	if (original === undefined) {
		return (
			<WindowedSkeletonCells
				layout={layout}
				index={index}
				ariaRowIndex={ariaRowIndex}
				rowHeight={rowHeight}
				activeColumn={activeColumn}
				rowActive={rowActive}
			/>
		)
	}
	// Rows outside TanStack's row model: built on the table's own features, once per change.
	const row = constructRow(table, rowKey, original, index, 0) as Row<
		DataGridFeatures,
		TData
	>
	const cells = [...row.getStartVisibleCells(), ...row.getCenterVisibleCells()] as Cell<
		DataGridFeatures,
		TData,
		unknown
	>[]
	const endCells = row.getEndVisibleCells() as Cell<DataGridFeatures, TData, unknown>[]

	return (
		<tr
			role='row'
			aria-rowindex={ariaRowIndex}
			data-row-index={index}
			data-row-id={row.id}
			data-active={rowActive || undefined}
			style={{ height: rowHeight }}
			onClick={() => onActivate(index)}
			className={cn('cursor-default', layout.className)}>
			{cells.map((cell, column) => (
				<DataGridTableBodyRowCell
					cell={cell}
					key={cell.id}
					cellProps={cellAttributes(column, activeColumn)}>
					{flexRender(cell.column.columnDef.cell, cell.getContext())}
				</DataGridTableBodyRowCell>
			))}
			{resizable && hasRightPinnedColumns ? <DataGridTableFillBodyCell /> : null}
			{endCells.map((cell, offset) => (
				<DataGridTableBodyRowCell
					cell={cell}
					key={cell.id}
					cellProps={cellAttributes(cells.length + offset, activeColumn)}>
					{flexRender(cell.column.columnDef.cell, cell.getContext())}
				</DataGridTableBodyRowCell>
			))}
			{resizable && !hasRightPinnedColumns ? <DataGridTableFillBodyCell /> : null}
		</tr>
	)
}

const WindowedRow = memo(
	WindowedRowImpl,
	areWindowedRowPropsEqual
) as typeof WindowedRowImpl

function WindowedSkeletonCells<TData extends RowData>({
	layout,
	index,
	ariaRowIndex,
	rowHeight,
	activeColumn,
	rowActive
}: {
	layout: WindowedRowLayout<TData>
	index: number
	ariaRowIndex: number
	rowHeight: number
	activeColumn: number | null
	rowActive: boolean
}) {
	const { columns, startCount, resizable, pinnable, hasRightPinnedColumns } = layout

	const renderCell = (column: WindowedColumn<TData>, position: number) => (
		<td
			key={column.id}
			{...cellAttributes(position, activeColumn)}
			data-pinned={column.getIsPinned() || undefined}
			style={{
				...(pinnable && column.getCanPin() && getPinningStyles(column)),
				...(resizable && { width: `calc(var(--col-${column.id}-size) * 1px)` })
			}}
			className={cn(
				'px-2 align-middle',
				pinnable && column.getCanPin() && 'data-pinned:bg-background data-pinned:isolate'
			)}>
			{column.columnDef.meta?.skeleton ?? (
				<Skeleton
					variant='text'
					animated={false}
					innerClassName='w-full gap-0 [&>*:last-child]:hidden'
				/>
			)}
		</td>
	)

	return (
		<tr
			role='row'
			aria-rowindex={ariaRowIndex}
			aria-busy='true'
			data-row-index={index}
			data-skeleton=''
			data-active={rowActive || undefined}
			style={{ height: rowHeight }}
			className={cn(layout.className, 'cursor-default')}>
			{columns
				.slice(0, startCount)
				.map((column, position) => renderCell(column, position))}
			{resizable && hasRightPinnedColumns ? <DataGridTableFillBodyCell /> : null}
			{columns
				.slice(startCount)
				.map((column, offset) => renderCell(column, startCount + offset))}
			{resizable && !hasRightPinnedColumns ? <DataGridTableFillBodyCell /> : null}
		</tr>
	)
}

/** Focusable content inside a cell, entered with F2 (APG grid). */
const CELL_INTERACTIVE_SELECTOR =
	'a[href], button, input, select, textarea, [contenteditable="true"], [tabindex]'

/**
 * The server mode of `DataGridTableVirtual`: `count` is the source's total, rows
 * come from loaded blocks, and unloaded indices render fixed-height skeletons.
 */
function DataGridTableWindowed<TData extends RowData>({
	source,
	height = DATA_GRID_WINDOWED_HEIGHT,
	rowHeight = DATA_GRID_DENSE_ROW_HEIGHT,
	overscan = DATA_GRID_WINDOWED_OVERSCAN,
	renderHeader = true,
	footerContent,
	'aria-label': ariaLabel,
	'aria-labelledby': ariaLabelledBy,
	onRowActivate,
	refusalMessage = 'Too many results to list. Add a filter to narrow them.',
	errorMessage = "Results couldn't be loaded.",
	blockErrorMessage = "Some rows couldn't be loaded.",
	retryLabel = 'Try again'
}: DataGridTableWindowedProps<TData>) {
	const { table, props } = useDataGrid<TData>()
	const state = useSyncExternalStore(source.subscribe, source.getState, source.getState)
	const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null)
	const fillWidth = useDataGridFillWidth(scrollElement)
	const tableRef = useRef<HTMLTableElement | null>(null)
	const theadRef = useRef<HTMLTableSectionElement | null>(null)
	// The pixel offset lives in a ref; only the first row's index re-renders the grid.
	const scrollTopRef = useRef(0)
	const [scrollRow, setScrollRow] = useState(0)
	const [active, setActive] = useState<ActiveCell | null>(null)
	const [refreshing, setRefreshing] = useState(false)
	const [refreshFailed, setRefreshFailed] = useState(false)
	const refreshSequenceRef = useRef(0)
	const pendingFocusRef = useRef(false)
	const focusedCellRef = useRef<HTMLElement | null>(null)
	const viewportHeight = useViewportHeight(
		scrollElement,
		typeof height === 'number' ? height : DATA_GRID_WINDOWED_HEIGHT
	)

	const mergedHeaderGroups = getDataGridTableMergedHeaderGroups(table)
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)
	const columns = getDataGridTableOrderedVisibleColumns(table)
	const resizable = Boolean(props.tableLayout?.columnsResizable)
	const layout: WindowedRowLayout<TData> = {
		columns,
		columnSignature: columns
			.map((column) => `${column.id}:${column.getIsPinned() || ''}:${column.getSize()}`)
			.join('|'),
		startCount: columns.length - table.getEndVisibleLeafColumns().length,
		className: cn(
			// Accent, not muted: in dark, --muted equals --card, so a muted hover can't be seen.
			'hover:bg-accent/50 data-[active=true]:bg-accent/70 [&>td]:overflow-hidden [&>td]:whitespace-nowrap [&>td]:text-ellipsis',
			(onRowActivate || props.onRowClick) && 'cursor-pointer',
			!props.tableLayout?.stripped &&
				props.tableLayout?.rowBorder &&
				'[&:not(:last-child)>td]:border-b',
			props.tableLayout?.cellBorder && '*:last:border-e-0',
			props.tableLayout?.stripped &&
				'odd:bg-muted/90 odd:hover:bg-muted hover:bg-transparent',
			props.tableClassNames?.bodyRow
		),
		resizable,
		pinnable: Boolean(props.tableLayout?.columnsPinnable),
		hasRightPinnedColumns
	}
	const columnIndexById = new Map(
		columns.map((column, position) => [column.id, position])
	)
	const headerRowCount = renderHeader ? mergedHeaderGroups.length : 0
	const rowCount = state.status === 'ready' ? state.rowCount : 0
	const bodyHeight = Math.max(
		rowHeight,
		viewportHeight - (theadRef.current?.offsetHeight ?? 0)
	)
	const pageRows = Math.max(1, Math.floor(bodyHeight / rowHeight))

	const firstVisible = clamp(scrollRow, 0, Math.max(0, rowCount - 1))
	const start = Math.max(0, firstVisible - overscan)
	const end = Math.min(
		rowCount,
		firstVisible + Math.ceil(viewportHeight / rowHeight) + overscan
	)
	const resolvedActive =
		active && rowCount > 0
			? {
					index: clamp(active.index, 0, rowCount - 1),
					column: clamp(active.column, 0, Math.max(0, columns.length - 1))
				}
			: rowCount > 0
				? { index: 0, column: 0 }
				: null
	const activeRendered =
		resolvedActive !== null && resolvedActive.index >= start && resolvedActive.index < end

	useEffect(() => {
		if (end > start) source.ensureRange(start, end)
	}, [source, start, end, state.version, state.status])

	useLayoutEffect(() => {
		// A skeleton row swapped for its loaded row takes the focused cell with it.
		const lostFocus =
			focusedCellRef.current !== null &&
			!focusedCellRef.current.isConnected &&
			(document.activeElement === null || document.activeElement === document.body)
		if ((!pendingFocusRef.current && !lostFocus) || !resolvedActive) return
		const cell = tableRef.current?.querySelector<HTMLElement>(
			`tr[data-row-index="${resolvedActive.index}"] > [data-col-index="${resolvedActive.column}"]`
		)
		if (!cell) return
		pendingFocusRef.current = false
		focusedCellRef.current = cell
		cell.focus({ preventScroll: true })
	})

	const scrollTo = useCallback(
		(top: number) => {
			const next = Math.max(0, top)
			if (scrollElement) scrollElement.scrollTop = next
			scrollTopRef.current = next
			setScrollRow(Math.floor(next / rowHeight))
		},
		[scrollElement, rowHeight]
	)

	const revealRow = (index: number) => {
		const top = index * rowHeight
		const scrollTop = scrollTopRef.current
		if (top < scrollTop) scrollTo(top)
		else if (top + rowHeight > scrollTop + bodyHeight)
			scrollTo(top + rowHeight - bodyHeight)
	}

	const moveTo = (index: number, column: number) => {
		if (rowCount === 0) return
		const next = {
			index: clamp(index, 0, rowCount - 1),
			column: clamp(column, 0, Math.max(0, columns.length - 1))
		}
		setActive(next)
		revealRow(next.index)
		pendingFocusRef.current = true
	}

	const onRowClick = props.onRowClick
	const activateRow = useCallback(
		(index: number) => {
			const row = source.getRow(index)
			if (row === undefined) return
			if (onRowActivate) onRowActivate(row, index)
			else onRowClick?.(row as never)
		},
		[source, onRowActivate, onRowClick]
	)

	const handleKeyDown = (event: ReactKeyboardEvent<HTMLTableElement>) => {
		if (!resolvedActive) return
		const target = event.target as HTMLElement
		const cell = target.closest?.<HTMLElement>('tbody [data-col-index]')
		if (!cell) return
		// A link, button or input inside a cell keeps its own keys; Escape returns to the cell.
		if (target !== cell) {
			if (event.key === 'Escape') {
				event.preventDefault()
				cell.focus()
			}
			return
		}
		const { index, column } = resolvedActive
		const lastColumn = columns.length - 1
		const ctrl = event.ctrlKey || event.metaKey
		switch (event.key) {
			case 'ArrowDown':
				moveTo(index + 1, column)
				break
			case 'ArrowUp':
				moveTo(index - 1, column)
				break
			case 'ArrowRight':
				moveTo(index, column + 1)
				break
			case 'ArrowLeft':
				moveTo(index, column - 1)
				break
			case 'PageDown':
				moveTo(index + pageRows, column)
				break
			case 'PageUp':
				moveTo(index - pageRows, column)
				break
			case 'Home':
				moveTo(ctrl ? 0 : index, 0)
				break
			case 'End':
				moveTo(ctrl ? rowCount - 1 : index, lastColumn)
				break
			case 'Enter':
				activateRow(index)
				break
			case 'F2': {
				const inner = cell.querySelector<HTMLElement>(CELL_INTERACTIVE_SELECTOR)
				if (!inner) return
				inner.focus()
				break
			}
			default:
				return
		}
		event.preventDefault()
	}

	const handleFocus = (event: FocusEvent<HTMLElement>) => {
		const cell = (event.target as HTMLElement).closest?.('[data-col-index]')
		const rowElement = cell?.closest('tr[data-row-index]')
		if (cell && rowElement) {
			focusedCellRef.current = cell as HTMLElement
			const index = Number(rowElement.getAttribute('data-row-index'))
			const column = Number(cell.getAttribute('data-col-index'))
			if (
				active === null ||
				resolvedActive?.index !== index ||
				resolvedActive.column !== column
			)
				setActive({ index, column })
			return
		}
		// The table holds the tab stop while the active row is scrolled out of view.
		if (event.target === tableRef.current && resolvedActive)
			moveTo(resolvedActive.index, resolvedActive.column)
	}

	const handleScroll = (event: UIEvent<HTMLDivElement>) => {
		scrollTopRef.current = event.currentTarget.scrollTop
		setScrollRow(Math.floor(scrollTopRef.current / rowHeight))
	}

	const handleBlur = (event: FocusEvent<HTMLElement>) => {
		const next = event.relatedTarget as Node | null
		if (next && !tableRef.current?.contains(next)) focusedCellRef.current = null
	}

	const handleRefresh = async () => {
		if (refreshing) return
		const sequence = ++refreshSequenceRef.current
		const anchorIndex = rowCount > 0 ? firstVisible : 0
		const offset = scrollTopRef.current - anchorIndex * rowHeight
		const hadFocus = Boolean(tableRef.current?.contains(document.activeElement))
		const anchors: DataGridBlockAnchor[] = []
		const anchorRow = source.getRow(anchorIndex)
		if (anchorRow !== undefined)
			anchors.push({ key: source.getRowKey(anchorRow), index: anchorIndex })
		const activeRow = resolvedActive ? source.getRow(resolvedActive.index) : undefined
		if (resolvedActive && activeRow !== undefined)
			anchors.push({ key: source.getRowKey(activeRow), index: resolvedActive.index })

		setRefreshing(true)
		setRefreshFailed(false)
		let found: (number | undefined)[] | null
		try {
			found = await source.refresh(anchors)
		} catch {
			if (sequence !== refreshSequenceRef.current) return
			setRefreshing(false)
			setRefreshFailed(true)
			return
		}
		if (sequence !== refreshSequenceRef.current) return
		setRefreshing(false)
		// Superseded by another refresh: that one restores the position.
		if (found === null) return

		const lastIndex = Math.max(0, source.getState().rowCount - 1)
		// Rows that were not loaded gave no anchor, so there is no position to restore.
		if (anchorRow !== undefined)
			scrollTo((found[0] ?? clamp(anchorIndex, 0, lastIndex)) * rowHeight + offset)
		if (active && resolvedActive && activeRow !== undefined) {
			setActive({
				index: found[anchors.length - 1] ?? clamp(resolvedActive.index, 0, lastIndex),
				column: resolvedActive.column
			})
			pendingFocusRef.current = hadFocus
		}
	}

	// A stale source refreshes itself, anchored on the rows in view; a failed try waits, then repeats.
	const refreshRef = useRef(handleRefresh)
	refreshRef.current = handleRefresh
	useEffect(() => {
		if (!state.stale || refreshing) return
		if (!refreshFailed) {
			void refreshRef.current()
			return
		}
		const timer = setTimeout(
			() => void refreshRef.current(),
			DATA_GRID_REFRESH_RETRY_DELAY
		)
		return () => clearTimeout(timer)
	}, [state.stale, refreshing, refreshFailed])

	const handleRetry = () => {
		source.retry()
	}

	const renderBody = () => {
		if (state.status === 'refused' || state.status === 'error') {
			return (
				<WindowedUtilityRow
					columnCount={columns.length}
					height={0}
					className='text-muted-foreground py-6 text-center text-sm'>
					{state.status === 'refused' ? (
						refusalMessage
					) : (
						<div className='flex flex-col items-center gap-2'>
							<span>{errorMessage}</span>
							<Button size='xs' variant='outline' onClick={handleRetry}>
								{retryLabel}
							</Button>
						</div>
					)}
				</WindowedUtilityRow>
			)
		}
		if (state.status === 'ready' && rowCount === 0) return <DataGridTableEmpty />

		const rows: ReactNode[] = []
		const count = state.status === 'opening' ? Math.min(pageRows, 20) : end - start
		const first = state.status === 'opening' ? 0 : start
		rows.push(
			<WindowedUtilityRow
				key='windowed-spacer-start'
				columnCount={columns.length}
				height={first * rowHeight}
			/>
		)
		for (let index = first; index < first + count; index++) {
			const original = state.status === 'ready' ? source.getRow(index) : undefined
			const rowKey =
				original === undefined ? `skeleton-${index}` : source.getRowKey(original)
			const rowActive = resolvedActive?.index === index
			// Row 0 holds the tab stop from the start; it is highlighted only once someone picks a row.
			const rowHighlighted = rowActive && active !== null
			rows.push(
				<WindowedRow<TData>
					key={rowKey}
					table={table}
					columnDefs={table.options.columns}
					layout={layout}
					original={original}
					rowKey={rowKey}
					version={state.version}
					index={index}
					ariaRowIndex={headerRowCount + index + 1}
					rowHeight={rowHeight}
					activeColumn={rowActive ? resolvedActive.column : null}
					rowActive={rowHighlighted}
					onActivate={activateRow}
				/>
			)
		}
		rows.push(
			<WindowedUtilityRow
				key='windowed-spacer-end'
				columnCount={columns.length}
				height={Math.max(0, rowCount - (first + count)) * rowHeight}
			/>
		)
		return rows
	}

	const renderNotice = () => {
		if (state.status === 'ready' && state.error !== undefined) {
			return (
				<>
					<span className='text-muted-foreground'>{blockErrorMessage}</span>
					<span aria-hidden='true' className='text-muted-foreground'>
						·
					</span>
					<Button size='xs' variant='outline' onClick={handleRetry}>
						{retryLabel}
					</Button>
				</>
			)
		}
		return null
	}

	const notice = renderNotice()
	const scrollStyle: CSSProperties = {
		height,
		overflow: 'auto',
		position: 'relative',
		['--data-grid-fill-size' as string]: `${fillWidth}px`
	}

	return (
		<div data-slot='data-grid-windowed' className='flex min-h-0 flex-col'>
			<div
				role='status'
				data-slot='data-grid-windowed-notice'
				className={cn(
					'flex items-center gap-2 text-sm',
					notice ? 'border-b px-3 py-1.5' : 'sr-only'
				)}>
				{notice}
			</div>
			<div
				ref={setScrollElement}
				data-slot='data-grid-table-viewport'
				onScroll={handleScroll}
				style={scrollStyle}>
				<DataGridTableBase
					tableRef={tableRef}
					tableProps={{
						role: 'grid',
						'aria-label': ariaLabel,
						'aria-labelledby': ariaLabelledBy,
						'aria-rowcount': headerRowCount + rowCount,
						'aria-colcount': columns.length,
						'aria-busy': state.status === 'opening' || undefined,
						tabIndex: activeRendered ? undefined : 0,
						onKeyDown: handleKeyDown,
						onFocus: handleFocus,
						onBlur: handleBlur
					}}>
					{renderHeader && (
						<DataGridTableHead ref={theadRef}>
							{mergedHeaderGroups.map((headerGroup, groupIndex) => {
								const ordered = [
									...headerGroup.headers.filter(
										(header) => header.column.getIsPinned() !== 'end'
									),
									...headerGroup.headers.filter(
										(header) => header.column.getIsPinned() === 'end'
									)
								]
								const startCount = ordered.findIndex(
									(header) => header.column.getIsPinned() === 'end'
								)
								return (
									<DataGridTableHeadRow
										key={headerGroup.id}
										rowId={headerGroup.id}
										ariaRowIndex={groupIndex + 1}>
										{ordered.map((header, position) => {
											// A group header starts at its first visible leaf column.
											const leafPositions = header.column
												.getLeafColumns()
												.map((leaf) => columnIndexById.get(leaf.id))
												.filter((value): value is number => value !== undefined)
											const ariaColIndex =
												leafPositions.length > 0
													? Math.min(...leafPositions) + 1
													: undefined
											return (
												<HeadCellWithFill
													key={header.id}
													fillBefore={
														resizable && hasRightPinnedColumns && position === startCount
													}>
													<DataGridTableHeadRowCell
														header={header}
														ariaColIndex={ariaColIndex}>
														{header.isPlaceholder
															? null
															: flexRender(
																	header.column.columnDef.header,
																	header.getContext()
																)}
														{resizable && header.column.getCanResize() && (
															<DataGridTableHeadRowCellResize header={header} />
														)}
													</DataGridTableHeadRowCell>
												</HeadCellWithFill>
											)
										})}
										{resizable && !hasRightPinnedColumns ? (
											<DataGridTableFillHeadCell />
										) : null}
									</DataGridTableHeadRow>
								)
							})}
						</DataGridTableHead>
					)}
					<DataGridTableBody>{renderBody()}</DataGridTableBody>
					{footerContent && <DataGridTableFoot>{footerContent}</DataGridTableFoot>}
				</DataGridTableBase>
			</div>
		</div>
	)
}

function HeadCellWithFill({
	fillBefore,
	children
}: {
	fillBefore: boolean
	children: ReactNode
}) {
	return (
		<>
			{fillBefore ? <DataGridTableFillHeadCell /> : null}
			{children}
		</>
	)
}

export { DataGridTableWindowed }
