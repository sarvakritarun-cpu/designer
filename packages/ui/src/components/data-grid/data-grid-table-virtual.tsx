import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { flexRender } from '@tanstack/react-table'
import type { Column, Row, RowData } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import type {
	VirtualItem,
	Virtualizer,
	VirtualizerOptions
} from '@tanstack/react-virtual'
import { cn } from '../../lib/cn'
import { Skeleton } from '../skeleton'
import { Spinner } from '../spinner'
import {
	type DataGridFeatures,
	type DataGridTableInstance,
	useDataGrid
} from './data-grid'
import type { DataGridBlockSource } from './data-grid-block-store'
import {
	DataGridTableBase,
	DataGridTableBody,
	DataGridTableEmpty,
	DataGridTableFillBodyCell,
	DataGridTableFillHeadCell,
	DataGridTableFoot,
	DataGridTableHead,
	DataGridTableHeadRow,
	DataGridTableHeadRowCell,
	DataGridTableHeadRowCellResize,
	DataGridTableRenderedRow,
	DataGridTableRowSpacer,
	DataGridTableSkeletonRows,
	DataGridTableViewport,
	getDataGridTableMergedHeaderGroups,
	getDataGridTableRowSections,
	getPinningStyles,
	hasDataGridTableRightPinnedColumns
} from './data-grid-table'
import {
	DataGridTableWindowed,
	type DataGridTableWindowedProps
} from './data-grid-table-windowed'

const VIRTUAL_SKELETON_ROWS = 10

type DataGridTableVirtualScrollElements = {
	containerElement: HTMLDivElement | null
	scrollElement: HTMLElement | null
}

type DataGridTableVirtualizerInstance = Virtualizer<HTMLElement, HTMLTableRowElement>

type DataGridTableVirtualizerOptions<TData extends RowData> = Partial<
	Omit<
		VirtualizerOptions<HTMLElement, HTMLTableRowElement>,
		'count' | 'estimateSize' | 'getItemKey' | 'getScrollElement'
	>
> & {
	estimateSize?: (index: number, row: Row<DataGridFeatures, TData>) => number
	getItemKey?: (index: number, row: Row<DataGridFeatures, TData>) => string | number
	getScrollElement?: (elements: DataGridTableVirtualScrollElements) => HTMLElement | null
}

interface DataGridTableVirtualProps<TData extends RowData> {
	height?: number | string
	estimateSize?: number
	overscan?: number
	footerContent?: ReactNode
	renderHeader?: boolean
	onFetchMore?: () => void
	isFetchingMore?: boolean
	hasMore?: boolean
	fetchMoreOffset?: number
	virtualizerOptions?: DataGridTableVirtualizerOptions<TData>
}

/** Windowed (server) mode: set `blockSource` and the grid pages by index instead of appending. */
interface DataGridTableVirtualWindowedProps<TData extends RowData> extends Omit<
	DataGridTableWindowedProps<TData>,
	'source'
> {
	blockSource: DataGridBlockSource<TData>
}

type DataGridTableVirtualModeProps<TData extends RowData> =
	| (DataGridTableVirtualProps<TData> & { blockSource?: undefined })
	| DataGridTableVirtualWindowedProps<TData>

interface VirtualBodyProps<TData extends RowData> {
	table: DataGridTableInstance<TData>
	topRows: Row<DataGridFeatures, TData>[]
	centerRows: Row<DataGridFeatures, TData>[]
	bottomRows: Row<DataGridFeatures, TData>[]
	virtualItems: VirtualItem[]
	totalSize: number
	isVirtualizationEnabled: boolean
	isInfiniteMode: boolean
	isFetchingMore: boolean
	hasMore?: boolean
	loadingMoreMessage: ReactNode
	allRowsLoadedMessage: ReactNode
	measureRowRef?: (element: HTMLTableRowElement | null) => void
}

function DataGridTableVirtualPinnedPlaceholderCell<TData extends RowData>({
	column
}: {
	column: Column<DataGridFeatures, TData>
}) {
	const { props } = useDataGrid()
	const isPinned = column.getIsPinned()
	const isLastLeftPinned = isPinned === 'start' && column.getIsLastColumn('start')
	const isFirstRightPinned = isPinned === 'end' && column.getIsFirstColumn('end')

	return (
		<td
			aria-hidden='true'
			style={{
				...(props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					getPinningStyles(column)),
				...(props.tableLayout?.columnsResizable && {
					width: `calc(var(--col-${column.id}-size) * 1px)`
				})
			}}
			data-pinned={isPinned || undefined}
			data-last-col={isLastLeftPinned ? 'start' : isFirstRightPinned ? 'end' : undefined}
			className={cn(
				'p-0',
				props.tableLayout?.cellBorder && 'border-e',
				props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					'data-pinned:bg-background data-pinned:isolate [&[data-pinned=start][data-last-col=start]]:shadow-[inset_-1px_0_0_0_var(--border)] [&[data-pinned=end][data-last-col=end]]:shadow-[inset_1px_0_0_0_var(--border)]'
			)}
		/>
	)
}

function DataGridTableVirtualUtilityRow<TData extends RowData>({
	table,
	children,
	centerCellClassName,
	centerCellStyle,
	rowClassName,
	ariaHidden
}: {
	table: DataGridTableInstance<TData>
	children: ReactNode
	centerCellClassName?: string
	centerCellStyle?: CSSProperties
	rowClassName?: string
	ariaHidden?: boolean
}) {
	const { props } = useDataGrid()
	const leftVisibleColumns = table.getStartVisibleLeafColumns()
	const centerVisibleColumns = table.getCenterVisibleLeafColumns()
	const rightVisibleColumns = table.getEndVisibleLeafColumns()
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	return (
		<tr aria-hidden={ariaHidden || undefined} className={rowClassName}>
			{leftVisibleColumns.map((column) => (
				<DataGridTableVirtualPinnedPlaceholderCell column={column} key={column.id} />
			))}
			<td
				colSpan={Math.max(centerVisibleColumns.length, 1)}
				className={centerCellClassName}
				style={centerCellStyle}>
				{children}
			</td>
			{props.tableLayout?.columnsResizable && hasRightPinnedColumns ? (
				<DataGridTableFillBodyCell />
			) : null}
			{rightVisibleColumns.map((column) => (
				<DataGridTableVirtualPinnedPlaceholderCell column={column} key={column.id} />
			))}
			{props.tableLayout?.columnsResizable && !hasRightPinnedColumns ? (
				<DataGridTableFillBodyCell />
			) : null}
		</tr>
	)
}

function DataGridTableVirtualSpacer<TData extends RowData>({
	table,
	height
}: {
	table: DataGridTableInstance<TData>
	height: number
}) {
	if (height <= 0) return null

	return (
		<DataGridTableVirtualUtilityRow
			table={table}
			ariaHidden
			centerCellClassName='p-0'
			centerCellStyle={{ height, padding: 0 }}>
			{null}
		</DataGridTableVirtualUtilityRow>
	)
}

function DataGridTableVirtualStatusRow<TData extends RowData>({
	table,
	children,
	className
}: {
	table: DataGridTableInstance<TData>
	children: ReactNode
	className?: string
}) {
	return (
		<DataGridTableVirtualUtilityRow
			table={table}
			centerCellClassName={cn(
				'text-muted-foreground py-4 text-center text-sm',
				className
			)}>
			{children}
		</DataGridTableVirtualUtilityRow>
	)
}

function DataGridTableVirtualBody<TData extends RowData>({
	table,
	topRows,
	centerRows,
	bottomRows,
	virtualItems,
	totalSize,
	isVirtualizationEnabled,
	isInfiniteMode,
	isFetchingMore,
	hasMore,
	loadingMoreMessage,
	allRowsLoadedMessage,
	measureRowRef
}: VirtualBodyProps<TData>) {
	const { isLoading, props } = useDataGrid()
	const totalRows = topRows.length + centerRows.length + bottomRows.length

	// A first load draws skeleton rows, as the paged body does, never the empty message.
	if (isLoading && props.loadingMode === 'skeleton')
		return (
			<DataGridTableSkeletonRows
				table={table}
				rowCount={table.state.pagination?.pageSize ?? VIRTUAL_SKELETON_ROWS}
				placeholder={
					<Skeleton
						variant='text'
						animated={false}
						innerClassName='w-full gap-0 [&>*:last-child]:hidden'
					/>
				}
			/>
		)
	if (!totalRows) return <DataGridTableEmpty />

	const hasCenterRows = centerRows.length > 0
	const showFetchingRow = isInfiniteMode && isFetchingMore
	const showCompleteRow = isInfiniteMode && hasMore === false && totalRows > 0
	const hasMiddleSection = hasCenterRows || showFetchingRow || showCompleteRow
	const leadingSpacerHeight =
		isVirtualizationEnabled && hasCenterRows && virtualItems.length > 0
			? (virtualItems[0]?.start ?? 0)
			: 0
	const trailingSpacerHeight =
		isVirtualizationEnabled && hasCenterRows && virtualItems.length > 0
			? Math.max(0, totalSize - (virtualItems[virtualItems.length - 1]?.end ?? 0))
			: 0

	const renderedRows: ReactNode[] = []

	topRows.forEach((row, index) => {
		renderedRows.push(
			<DataGridTableRenderedRow
				key={row.id}
				row={row}
				pinnedBoundary={
					index === topRows.length - 1 && hasMiddleSection ? 'top' : undefined
				}
			/>
		)
	})

	if (isVirtualizationEnabled) {
		if (leadingSpacerHeight > 0) {
			renderedRows.push(
				<DataGridTableVirtualSpacer
					key='virtual-spacer-start'
					table={table}
					height={leadingSpacerHeight}
				/>
			)
		}

		virtualItems.forEach((virtualRow) => {
			const row = centerRows[virtualRow.index]

			if (!row) return

			renderedRows.push(
				<DataGridTableRenderedRow key={row.id} row={row} rowRef={measureRowRef} />
			)
		})

		if (trailingSpacerHeight > 0) {
			renderedRows.push(
				<DataGridTableVirtualSpacer
					key='virtual-spacer-end'
					table={table}
					height={trailingSpacerHeight}
				/>
			)
		}
	} else {
		centerRows.forEach((row) => {
			renderedRows.push(<DataGridTableRenderedRow key={row.id} row={row} />)
		})
	}

	if (showFetchingRow) {
		renderedRows.push(
			<DataGridTableVirtualStatusRow key='virtual-status-loading' table={table}>
				<div className='flex items-center justify-center gap-2'>
					<Spinner size='4' className='opacity-60' />
					{loadingMoreMessage}
				</div>
			</DataGridTableVirtualStatusRow>
		)
	}

	if (showCompleteRow) {
		renderedRows.push(
			<DataGridTableVirtualStatusRow
				key='virtual-status-complete'
				table={table}
				className='py-3 text-xs'>
				{allRowsLoadedMessage}
			</DataGridTableVirtualStatusRow>
		)
	}

	bottomRows.forEach((row, index) => {
		renderedRows.push(
			<DataGridTableRenderedRow
				key={row.id}
				row={row}
				pinnedBoundary={
					index === 0 && (topRows.length > 0 || hasMiddleSection) ? 'bottom' : undefined
				}
			/>
		)
	})

	return <>{renderedRows}</>
}

/**
 * Memoized virtual body: skip re-renders during active column resize.
 * Column widths update via CSS variables on the <table> element,
 * so the browser handles width changes without React re-renders.
 */
const MemoizedVirtualBody = memo(
	DataGridTableVirtualBody,
	(_prev, next) => !!next.table.state.columnResizing.isResizingColumn
) as typeof DataGridTableVirtualBody

function DataGridTableVirtualAppend<TData extends RowData>({
	height,
	estimateSize = 48,
	overscan = 10,
	footerContent,
	renderHeader = true,
	onFetchMore,
	isFetchingMore = false,
	hasMore,
	fetchMoreOffset = 0,
	virtualizerOptions
}: DataGridTableVirtualProps<TData>) {
	const { table, props } = useDataGrid<TData>()
	const mergedHeaderGroups = getDataGridTableMergedHeaderGroups(table)
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)
	const { topRows, centerRows, bottomRows } = getDataGridTableRowSections(
		table,
		props.tableLayout?.rowsPinnable
	)
	const isInfiniteMode = typeof onFetchMore === 'function'
	const [viewportElements, setViewportElements] =
		useState<DataGridTableVirtualScrollElements>({
			containerElement: null,
			scrollElement: null
		})

	const {
		estimateSize: customEstimateSize,
		getItemKey: customGetItemKey,
		getScrollElement: customGetScrollElement,
		measureElement: customMeasureElement,
		overscan: customOverscan,
		...virtualizerOptionsRest
	} = virtualizerOptions ?? {}

	const isVirtualizationEnabled = virtualizerOptions?.enabled !== false
	const loadingMoreMessage =
		props.fetchingMoreMessage || props.loadingMessage || 'Loading...'
	const allRowsLoadedMessage = props.allRowsLoadedMessage || 'All records loaded'

	// A set height means the grid scrolls in its own box. Only a grid without one adopts an
	// enclosing scroll area, which must bound it, or every row counts as visible (APP-1762).
	const adoptsScrollArea = height === undefined
	const handleViewportRef = useCallback((node: HTMLDivElement | null) => {
		setViewportElements({
			containerElement: node,
			scrollElement:
				(node?.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null) ??
				node
		})
	}, [])
	const handleScrollBoxRef = useCallback((node: HTMLDivElement | null) => {
		setViewportElements({ containerElement: node, scrollElement: node })
	}, [])

	const usesExternalScrollArea =
		customGetScrollElement === undefined &&
		viewportElements.scrollElement !== null &&
		viewportElements.scrollElement !== viewportElements.containerElement

	const resolveScrollElement = useCallback(() => {
		if (customGetScrollElement) {
			return customGetScrollElement(viewportElements)
		}

		return viewportElements.scrollElement
	}, [customGetScrollElement, viewportElements])

	const resolveItemKey = useCallback(
		(index: number) => {
			const row = centerRows[index]

			if (!row) return index

			return customGetItemKey?.(index, row) ?? row.id ?? index
		},
		[centerRows, customGetItemKey]
	)

	const resolveEstimateSize = useCallback(
		(index: number) => {
			const row = centerRows[index]

			return row ? (customEstimateSize?.(index, row) ?? estimateSize) : estimateSize
		},
		[centerRows, customEstimateSize, estimateSize]
	)

	const virtualizer = useVirtualizer({
		count: centerRows.length,
		getScrollElement: resolveScrollElement,
		getItemKey: resolveItemKey,
		estimateSize: resolveEstimateSize,
		overscan: customOverscan ?? overscan,
		measureElement: customMeasureElement,
		...virtualizerOptionsRest
	}) as DataGridTableVirtualizerInstance

	const virtualItems = isVirtualizationEnabled ? virtualizer.getVirtualItems() : []
	const totalSize = isVirtualizationEnabled ? virtualizer.getTotalSize() : 0
	const measureRowRef =
		isVirtualizationEnabled && customMeasureElement
			? virtualizer.measureElement
			: undefined
	const resolvedFetchMoreOffset = Math.max(0, fetchMoreOffset)

	// Rows differ in height and an expanded row adds a second <tr>, so each drawn row is measured
	// with its expansion; on estimates alone the spacers drift and the list jumps (APP-1762).
	const measuresRows = isVirtualizationEnabled && !customMeasureElement
	const indexById = useMemo(
		() => new Map(centerRows.map((row, index) => [row.id, index])),
		[centerRows]
	)
	const measureRenderedRows = useCallback(() => {
		const body = viewportElements.containerElement?.querySelector(
			'[data-slot="data-grid-table-body"]'
		)
		if (!body) return
		const sizes: [index: number, size: number][] = []
		for (const element of body.children) {
			if (!(element instanceof HTMLElement) || element.dataset.rowId === undefined)
				continue
			const index = indexById.get(element.dataset.rowId)
			if (index === undefined) continue
			const next = element.nextElementSibling
			const expansion =
				next instanceof HTMLElement &&
				next.dataset.slot === 'data-grid-table-row-expanded'
					? next.getBoundingClientRect().height
					: 0
			sizes.push([index, element.getBoundingClientRect().height + expansion])
		}
		// Only rows wholly above the view hold the scroll in place; the default also moves it for a
		// partly visible row, pushing a row being expanded out of view. Which rows those are is fixed
		// before the pass, since each resize can move the offset and the later rows.
		const offset = virtualizer.scrollOffset ?? 0
		const above = new Set(
			virtualizer
				.getVirtualItems()
				.filter((item) => item.end <= offset)
				.map((item) => item.index)
		)
		virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item) =>
			above.has(item.index)
		for (const [index, size] of sizes) virtualizer.resizeItem(index, size)
	}, [indexById, viewportElements.containerElement, virtualizer])

	useLayoutEffect(() => {
		if (measuresRows) measureRenderedRows()
	})

	// Content that settles after render, such as an expanded row's detail loading, resizes the body.
	useEffect(() => {
		const body = viewportElements.containerElement?.querySelector(
			'[data-slot="data-grid-table-body"]'
		)
		if (!measuresRows || !body || typeof ResizeObserver === 'undefined') return
		const observer = new ResizeObserver(() => measureRenderedRows())
		observer.observe(body)
		return () => observer.disconnect()
	}, [measureRenderedRows, measuresRows, viewportElements.containerElement])

	useEffect(() => {
		if (
			!isVirtualizationEnabled ||
			!isInfiniteMode ||
			hasMore === false ||
			isFetchingMore
		) {
			return
		}

		const lastItem = virtualItems[virtualItems.length - 1]
		if (!lastItem) return

		if (lastItem.index >= centerRows.length - 1 - resolvedFetchMoreOffset) {
			onFetchMore?.()
		}
	}, [
		centerRows.length,
		hasMore,
		isFetchingMore,
		isInfiniteMode,
		isVirtualizationEnabled,
		onFetchMore,
		resolvedFetchMoreOffset,
		virtualItems
	])

	const grid = (
		<DataGridTableViewport
			viewportRef={adoptsScrollArea ? handleViewportRef : undefined}
			className={!usesExternalScrollArea ? 'block' : undefined}
			style={
				adoptsScrollArea && !usesExternalScrollArea
					? { overflow: 'auto', position: 'relative' }
					: undefined
			}>
			<DataGridTableBase>
				{renderHeader && (
					<DataGridTableHead>
						{mergedHeaderGroups.map((headerGroup) => (
							<DataGridTableHeadRow key={headerGroup.id} rowId={headerGroup.id}>
								{headerGroup.headers
									.filter((header) => header.column.getIsPinned() !== 'end')
									.map((header) => {
										const { column } = header

										return (
											<DataGridTableHeadRowCell header={header} key={header.id}>
												{header.isPlaceholder
													? null
													: flexRender(
															header.column.columnDef.header,
															header.getContext()
														)}
												{props.tableLayout?.columnsResizable && column.getCanResize() && (
													<DataGridTableHeadRowCellResize header={header} />
												)}
											</DataGridTableHeadRowCell>
										)
									})}
								{props.tableLayout?.columnsResizable && hasRightPinnedColumns ? (
									<DataGridTableFillHeadCell />
								) : null}
								{headerGroup.headers
									.filter((header) => header.column.getIsPinned() === 'end')
									.map((header) => {
										const { column } = header

										return (
											<DataGridTableHeadRowCell header={header} key={header.id}>
												{header.isPlaceholder
													? null
													: flexRender(
															header.column.columnDef.header,
															header.getContext()
														)}
												{props.tableLayout?.columnsResizable && column.getCanResize() && (
													<DataGridTableHeadRowCellResize header={header} />
												)}
											</DataGridTableHeadRowCell>
										)
									})}
								{props.tableLayout?.columnsResizable && !hasRightPinnedColumns ? (
									<DataGridTableFillHeadCell />
								) : null}
							</DataGridTableHeadRow>
						))}
					</DataGridTableHead>
				)}

				{renderHeader &&
					(props.tableLayout?.stripped || !props.tableLayout?.rowBorder) && (
						<DataGridTableRowSpacer />
					)}

				<DataGridTableBody>
					<MemoizedVirtualBody
						table={table}
						topRows={topRows}
						centerRows={centerRows}
						bottomRows={bottomRows}
						virtualItems={virtualItems}
						totalSize={totalSize}
						isVirtualizationEnabled={isVirtualizationEnabled}
						isInfiniteMode={isInfiniteMode}
						isFetchingMore={isFetchingMore}
						hasMore={hasMore}
						loadingMoreMessage={loadingMoreMessage}
						allRowsLoadedMessage={allRowsLoadedMessage}
						measureRowRef={measureRowRef}
					/>
				</DataGridTableBody>

				{footerContent && <DataGridTableFoot>{footerContent}</DataGridTableFoot>}
			</DataGridTableBase>
		</DataGridTableViewport>
	)

	if (adoptsScrollArea) return grid

	// Size containment keeps the box at the frame's width rather than the table's (a
	// fit-content scroll area would widen it), so its vertical scrollbar stays in view.
	return (
		<div
			ref={handleScrollBoxRef}
			data-slot='data-grid-table-scroll'
			style={{ height, overflow: 'auto', position: 'relative', contain: 'inline-size' }}>
			{grid}
		</div>
	)
}

function DataGridTableVirtual<TData extends RowData>(
	props: DataGridTableVirtualModeProps<TData>
) {
	if (props.blockSource) {
		const { blockSource, ...windowedProps } = props
		return <DataGridTableWindowed<TData> source={blockSource} {...windowedProps} />
	}
	return <DataGridTableVirtualAppend<TData> {...props} />
}

export { DataGridTableVirtual }
export type {
	DataGridTableVirtualProps,
	DataGridTableVirtualWindowedProps,
	DataGridTableVirtualScrollElements,
	DataGridTableVirtualizerOptions
}
