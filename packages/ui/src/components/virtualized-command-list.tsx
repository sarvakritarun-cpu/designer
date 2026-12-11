import * as React from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'

/** Enough rows to fill any popover viewport while the virtualizer boots. */
const FALLBACK_ROW_COUNT = 24

interface VirtualizedCommandListProps<T> {
	items: T[]
	containerRef: React.RefObject<HTMLDivElement | null>
	/** Per-index estimate for mixed-height lists; wins over itemHeight. */
	estimateSize?: (index: number) => number
	footer?: React.ReactNode
	/** Estimate only — rows are measured once rendered, so drift self-corrects. */
	itemHeight?: number
	renderItem: (item: T, index: number) => React.ReactNode
	isOpen?: boolean
	skipReadinessGate?: boolean
}

export function VirtualizedCommandList<T>({
	items,
	containerRef,
	estimateSize,
	footer,
	itemHeight = 36,
	renderItem,
	isOpen = false,
	skipReadinessGate = false
}: VirtualizedCommandListProps<T>) {
	const [isReady, setIsReady] = React.useState(skipReadinessGate)

	React.useEffect(() => {
		if (skipReadinessGate) {
			setIsReady(true)
			return
		}

		if (!isOpen || !containerRef.current) {
			setIsReady(false)
			return
		}

		const timeoutId = setTimeout(() => {
			requestAnimationFrame(() => {
				if (containerRef.current) {
					setIsReady(true)
				}
			})
		}, 32)

		return () => {
			clearTimeout(timeoutId)
			setIsReady(false)
		}
	}, [containerRef, isOpen, skipReadinessGate])

	const estimate = React.useCallback(
		(index: number) => estimateSize?.(index) ?? itemHeight,
		[estimateSize, itemHeight]
	)

	const virtualizer = useVirtualizer({
		count: items.length,
		getScrollElement: () => containerRef.current,
		estimateSize: estimate,
		overscan: 5,
		enabled: (isOpen || skipReadinessGate) && isReady && !!containerRef.current
	})

	if (items.length === 0) {
		return null
	}

	/*
	 * The readiness gate exists because the virtualizer can't measure a scroll
	 * container that is still animating open — but rendering nothing outside
	 * the ready window made the popover open at its collapsed height and jump,
	 * and collapse to zero mid-exit when closing. The not-ready window renders
	 * a static first page of rows at estimateSize pitch; the virtualizer's
	 * first enabled frame uses the same estimates, so the handover moves
	 * nothing, and per-row measurement then corrects any estimate drift.
	 */
	const virtualReady = isReady && Boolean(containerRef.current)
	let virtualItems: Array<{ index: number; key: React.Key; start: number }>
	let totalSize: number
	if (virtualReady) {
		virtualItems = virtualizer.getVirtualItems()
		totalSize = virtualizer.getTotalSize()
	} else {
		virtualItems = []
		let start = 0
		const staticCount = Math.min(items.length, FALLBACK_ROW_COUNT)
		for (let index = 0; index < staticCount; index++) {
			virtualItems.push({ index, key: index, start })
			start += estimate(index)
		}
		totalSize = start
		for (let index = staticCount; index < items.length; index++) {
			totalSize += estimate(index)
		}
	}

	return (
		<>
			<div
				style={{
					height: `${Math.max(0, totalSize)}px`,
					width: '100%',
					position: 'relative'
				}}>
				{virtualItems.map((virtualItem) => {
					const item = items[virtualItem.index]
					if (!item) return null

					return (
						<div
							key={virtualItem.key}
							data-index={virtualItem.index}
							ref={virtualReady ? virtualizer.measureElement : undefined}
							style={{
								position: 'absolute',
								top: 0,
								left: 0,
								width: '100%',
								transform: `translateY(${virtualItem.start}px)`
							}}>
							{renderItem(item, virtualItem.index)}
						</div>
					)
				})}
			</div>
			{footer}
		</>
	)
}
