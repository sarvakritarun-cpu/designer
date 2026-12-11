'use client'

import {
	Fragment,
	memo,
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
	useState
} from 'react'
import type {
	CSSProperties,
	MouseEvent as ReactMouseEvent,
	ReactNode,
	TouchEvent as ReactTouchEvent,
	Ref,
	TableHTMLAttributes,
	TdHTMLAttributes
} from 'react'
import { cva } from 'class-variance-authority'
import { flexRender } from '@tanstack/react-table'
import type { Cell, Column, Header, Row, RowData } from '@tanstack/react-table'
import { cn } from '../../lib/cn'
import { Button } from '../button'
import { Checkbox } from '../checkbox'
import { Spinner } from '../spinner'
import {
	type DataGridFeatures,
	type DataGridTableInstance,
	useDataGrid
} from './data-grid'

const headerCellSpacingVariants = cva('', {
	variants: {
		size: {
			dense: 'px-2 h-8',
			default: 'px-3'
		}
	},
	defaultVariants: {
		size: 'default'
	}
})

const bodyCellSpacingVariants = cva('', {
	variants: {
		size: {
			dense: 'px-2 py-1.5',
			default: 'px-3 py-2'
		}
	},
	defaultVariants: {
		size: 'default'
	}
})

const footerCellSpacingVariants = cva('', {
	variants: {
		size: {
			dense: 'px-2 py-1.5',
			default: 'px-3 py-2'
		}
	},
	defaultVariants: {
		size: 'default'
	}
})

function getPinningStyles<TData extends RowData>(
	column: Column<DataGridFeatures, TData>
): CSSProperties {
	const isPinned = column.getIsPinned()

	return {
		left: isPinned === 'start' ? `${column.getStart('start')}px` : undefined,
		right: isPinned === 'end' ? `${column.getAfter('end')}px` : undefined,
		position: isPinned ? 'sticky' : undefined,
		transform: isPinned ? 'translateZ(0)' : undefined,
		contain: isPinned ? 'paint' : undefined,
		width: column.getSize(),
		zIndex: isPinned ? 30 : undefined,
		backgroundClip: isPinned ? 'padding-box' : undefined
	}
}

function getDataGridTreeIndentStyle<TData extends RowData>(
	row: Row<DataGridFeatures, TData>,
	indent = 20
): CSSProperties {
	return {
		['--data-grid-tree-padding' as string]: `${row.depth * indent}px`
	}
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
	if (!ref) return

	if (typeof ref === 'function') {
		ref(value)
		return
	}

	;(ref as { current: T | null }).current = value
}

type DataGridResizeStartEvent =
	ReactMouseEvent<HTMLDivElement> | ReactTouchEvent<HTMLDivElement>

type DataGridResizeDocumentEvent = globalThis.MouseEvent | globalThis.TouchEvent

function isDataGridTouchEvent(
	event: DataGridResizeStartEvent | DataGridResizeDocumentEvent
): event is ReactTouchEvent<HTMLDivElement> | globalThis.TouchEvent {
	return 'touches' in event
}

function getDataGridResizeEventClientX(
	event: DataGridResizeStartEvent | DataGridResizeDocumentEvent
) {
	if (isDataGridTouchEvent(event)) {
		return event.touches[0]?.clientX ?? event.changedTouches[0]?.clientX
	}

	return event.clientX
}

function startDataGridColumnResizeOnEnd<TData extends RowData>(
	event: DataGridResizeStartEvent,
	header: Header<DataGridFeatures, TData, unknown>,
	table: DataGridTableInstance<TData>
) {
	const column = table.getColumn(header.column.id)

	if (!column || !column.getCanResize()) return
	if (isDataGridTouchEvent(event) && event.touches.length > 1) return

	event.persist?.()

	const ownerDocument = event.currentTarget.ownerDocument
	const previousBodyCursor = ownerDocument.body.style.cursor
	const previousDocumentCursor = ownerDocument.documentElement.style.cursor
	const startSize = header.getSize()
	const dragStartClientX = getDataGridResizeEventClientX(event)
	const headerCell = event.currentTarget.closest('th')
	const headerRect = headerCell?.getBoundingClientRect()
	const startOffset =
		headerRect &&
		Number.isFinite(
			table.options.columnResizeDirection === 'rtl' ? headerRect.left : headerRect.right
		)
			? table.options.columnResizeDirection === 'rtl'
				? headerRect.left
				: headerRect.right
			: dragStartClientX

	if (typeof dragStartClientX !== 'number' || typeof startOffset !== 'number') {
		return
	}

	ownerDocument.body.style.cursor = 'col-resize'
	ownerDocument.documentElement.style.cursor = 'col-resize'

	const columnSizingStart = header
		.getLeafHeaders()
		.map(
			(leafHeader) =>
				[leafHeader.column.id, leafHeader.column.getSize()] as [string, number]
		)
	const directionMultiplier = table.options.columnResizeDirection === 'rtl' ? -1 : 1

	const updateOffset = (clientXPos?: number, commit = false) => {
		if (typeof clientXPos !== 'number') return

		const nextColumnSizing: Record<string, number> = {}
		const deltaOffset = (clientXPos - dragStartClientX) * directionMultiplier
		const deltaPercentage = Math.max(deltaOffset / startSize, -0.999999)

		columnSizingStart.forEach(([columnId, headerSize]) => {
			nextColumnSizing[columnId] =
				Math.round(Math.max(headerSize + headerSize * deltaPercentage, 0) * 100) / 100
		})

		table.setColumnResizing((old) => ({
			...old,
			startOffset,
			startSize,
			deltaOffset,
			deltaPercentage,
			columnSizingStart,
			isResizingColumn: column.id
		}))

		if (commit) {
			table.setColumnSizing((old) => ({
				...old,
				...nextColumnSizing
			}))
		}
	}

	const endResize = (clientXPos?: number) => {
		updateOffset(clientXPos, true)
		table.setColumnResizing((old) => ({
			...old,
			isResizingColumn: false,
			startOffset: null,
			startSize: null,
			deltaOffset: null,
			deltaPercentage: null,
			columnSizingStart: []
		}))
		ownerDocument.body.style.cursor = previousBodyCursor
		ownerDocument.documentElement.style.cursor = previousDocumentCursor
	}

	const mouseMoveHandler = (moveEvent: globalThis.MouseEvent) => {
		updateOffset(moveEvent.clientX)
	}
	const mouseUpHandler = (upEvent: globalThis.MouseEvent) => {
		ownerDocument.removeEventListener('mousemove', mouseMoveHandler)
		ownerDocument.removeEventListener('mouseup', mouseUpHandler)
		endResize(upEvent.clientX)
	}
	const touchMoveHandler = (moveEvent: globalThis.TouchEvent) => {
		if (moveEvent.cancelable) {
			moveEvent.preventDefault()
			moveEvent.stopPropagation()
		}

		updateOffset(getDataGridResizeEventClientX(moveEvent))
	}
	const touchEndHandler = (endEvent: globalThis.TouchEvent) => {
		ownerDocument.removeEventListener('touchmove', touchMoveHandler)
		ownerDocument.removeEventListener('touchend', touchEndHandler)

		if (endEvent.cancelable) {
			endEvent.preventDefault()
			endEvent.stopPropagation()
		}

		endResize(getDataGridResizeEventClientX(endEvent))
	}

	const passiveIfSupported = { passive: false } as const

	if (isDataGridTouchEvent(event)) {
		ownerDocument.addEventListener('touchmove', touchMoveHandler, passiveIfSupported)
		ownerDocument.addEventListener('touchend', touchEndHandler, passiveIfSupported)
	} else {
		ownerDocument.addEventListener('mousemove', mouseMoveHandler, passiveIfSupported)
		ownerDocument.addEventListener('mouseup', mouseUpHandler, passiveIfSupported)
	}

	table.setColumnResizing((old) => ({
		...old,
		startOffset,
		startSize,
		deltaOffset: 0,
		deltaPercentage: 0,
		columnSizingStart,
		isResizingColumn: column.id
	}))
}

type DataGridTablePinnedBoundary = 'top' | 'bottom'

function getDataGridTableRowSections<TData extends RowData>(
	table: DataGridTableInstance<TData>,
	rowsPinnable?: boolean
) {
	if (!rowsPinnable) {
		return {
			topRows: [] as Row<DataGridFeatures, TData>[],
			centerRows: table.getRowModel().rows as Row<DataGridFeatures, TData>[],
			bottomRows: [] as Row<DataGridFeatures, TData>[]
		}
	}

	return {
		topRows: table.getTopRows() as Row<DataGridFeatures, TData>[],
		centerRows: table.getCenterRows() as Row<DataGridFeatures, TData>[],
		bottomRows: table.getBottomRows() as Row<DataGridFeatures, TData>[]
	}
}

function getDataGridTableResolvedRows<TData extends RowData>(
	table: DataGridTableInstance<TData>,
	rowsPinnable?: boolean
) {
	const { topRows, centerRows, bottomRows } = getDataGridTableRowSections(
		table,
		rowsPinnable
	)
	const resolvedRows: Array<{
		row: Row<DataGridFeatures, TData>
		pinnedBoundary?: DataGridTablePinnedBoundary
	}> = []

	topRows.forEach((row, index) => {
		resolvedRows.push({
			row,
			pinnedBoundary:
				index === topRows.length - 1 && (centerRows.length > 0 || bottomRows.length > 0)
					? 'top'
					: undefined
		})
	})

	centerRows.forEach((row) => {
		resolvedRows.push({ row })
	})

	bottomRows.forEach((row, index) => {
		resolvedRows.push({
			row,
			pinnedBoundary:
				index === 0 && (centerRows.length > 0 || topRows.length > 0)
					? 'bottom'
					: undefined
		})
	})

	return resolvedRows
}

function getDataGridTableOrderedVisibleColumns<TData extends RowData>(
	table: DataGridTableInstance<TData>
) {
	return [
		...table.getStartVisibleLeafColumns(),
		...table.getCenterVisibleLeafColumns(),
		...table.getEndVisibleLeafColumns()
	] as Column<DataGridFeatures, TData>[]
}

function getDataGridTableOrderedVisibleCells<TData extends RowData>(
	row: Row<DataGridFeatures, TData>
) {
	return [
		...row.getStartVisibleCells(),
		...row.getCenterVisibleCells(),
		...row.getEndVisibleCells()
	] as Cell<DataGridFeatures, TData, unknown>[]
}

function getDataGridTableMergedHeaderGroups<TData extends RowData>(
	table: DataGridTableInstance<TData>
) {
	const leftHeaderGroups = table.getStartHeaderGroups()
	const centerHeaderGroups = table.getCenterHeaderGroups()
	const rightHeaderGroups = table.getEndHeaderGroups()
	const headerGroupCount = Math.max(
		leftHeaderGroups.length,
		centerHeaderGroups.length,
		rightHeaderGroups.length
	)

	return Array.from({ length: headerGroupCount }, (_, index) => {
		const leftGroup = leftHeaderGroups[index]
		const centerGroup = centerHeaderGroups[index]
		const rightGroup = rightHeaderGroups[index]

		return {
			id:
				[leftGroup?.id, centerGroup?.id, rightGroup?.id].filter(Boolean).join(':') ||
				`header-group-${index}`,
			headers: [
				...(leftGroup?.headers ?? []),
				...(centerGroup?.headers ?? []),
				...(rightGroup?.headers ?? [])
			] as Header<DataGridFeatures, TData, unknown>[]
		}
	})
}

function hasDataGridTableRightPinnedColumns<TData extends RowData>(
	table: DataGridTableInstance<TData>
) {
	return (table.state.columnPinning.end?.length ?? 0) > 0
}

function DataGridTableFillCol() {
	const { props } = useDataGrid()

	if (!props.tableLayout?.columnsResizable) return null

	return (
		<col
			data-slot='data-grid-table-fill-col'
			style={{ width: 'var(--data-grid-fill-size, 0px)' }}
		/>
	)
}

function DataGridTableFillHeadCell() {
	const { props } = useDataGrid()

	if (!props.tableLayout?.columnsResizable) return null

	return (
		<th
			aria-hidden='true'
			data-slot='data-grid-table-fill-head-cell'
			style={{ width: 'var(--data-grid-fill-size, 0px)' }}
			className='p-0'
		/>
	)
}

function DataGridTableFillBodyCell() {
	const { props } = useDataGrid()

	if (!props.tableLayout?.columnsResizable) return null

	return (
		<td
			aria-hidden='true'
			data-slot='data-grid-table-fill-body-cell'
			style={{ width: 'var(--data-grid-fill-size, 0px)' }}
			className='p-0'
		/>
	)
}

function DataGridTableFillFootCell() {
	const { props } = useDataGrid()

	if (!props.tableLayout?.columnsResizable) return null

	return (
		<td
			aria-hidden='true'
			data-slot='data-grid-table-fill-foot-cell'
			style={{ width: 'var(--data-grid-fill-size, 0px)' }}
			className='p-0'
		/>
	)
}

function DataGridTableBase({
	children,
	tableRef,
	tableProps
}: {
	children: ReactNode
	/** The windowed grid's handle and grid attributes; the other modes pass neither. */
	tableRef?: Ref<HTMLTableElement>
	tableProps?: TableHTMLAttributes<HTMLTableElement>
}) {
	const { props, table } = useDataGrid()
	const leftVisibleColumns = table.getStartVisibleLeafColumns()
	const centerVisibleColumns = table.getCenterVisibleLeafColumns()
	const rightVisibleColumns = table.getEndVisibleLeafColumns()
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	/**
	 * Compute column widths as CSS custom properties once upfront (memoized).
	 * Cells reference these via calc(var(--col-X-size) * 1px) so the browser
	 * handles width propagation without per-cell getSize() calls or React
	 * re-renders of the body.
	 */
	const columnSizeVars = useMemo(() => {
		if (!props.tableLayout?.columnsResizable) return undefined
		const headers = table.getFlatHeaders()
		const colSizes: Record<string, number> = {}
		for (let i = 0; i < headers.length; i++) {
			const header = headers[i]!
			colSizes[`--header-${header.id}-size`] = header.getSize()
			colSizes[`--col-${header.column.id}-size`] = header.column.getSize()
		}
		return colSizes
	}, [props.tableLayout?.columnsResizable, table.state.columnSizing])

	return (
		<table
			{...tableProps}
			ref={tableRef}
			data-slot='data-grid-table'
			className={cn(
				'text-foreground caption-bottom text-left align-middle text-sm font-normal rtl:text-right',
				props.tableLayout?.columnsResizable ? 'min-w-0' : 'w-full min-w-full',
				props.tableLayout?.width === 'auto' ? 'table-auto' : 'table-fixed',
				!props.tableLayout?.columnsResizable && '',
				!props.tableLayout?.columnsDraggable && 'border-separate border-spacing-0',
				props.tableClassNames?.base
			)}
			style={
				props.tableLayout?.columnsResizable
					? {
							...columnSizeVars,
							width: `calc(${table.getTotalSize()}px + var(--data-grid-fill-size, 0px))`
						}
					: undefined
			}>
			<colgroup>
				{[...leftVisibleColumns, ...centerVisibleColumns].map((column) => (
					<col
						key={column.id}
						style={
							props.tableLayout?.columnsResizable
								? { width: `calc(var(--col-${column.id}-size) * 1px)` }
								: props.tableLayout?.width === 'fixed'
									? { width: column.getSize() }
									: undefined
						}
					/>
				))}
				{hasRightPinnedColumns ? <DataGridTableFillCol /> : null}
				{rightVisibleColumns.map((column) => (
					<col
						key={column.id}
						style={
							props.tableLayout?.columnsResizable
								? { width: `calc(var(--col-${column.id}-size) * 1px)` }
								: props.tableLayout?.width === 'fixed'
									? { width: column.getSize() }
									: undefined
						}
					/>
				))}
				{!hasRightPinnedColumns ? <DataGridTableFillCol /> : null}
			</colgroup>
			{children}
		</table>
	)
}

// Columns fill the nearest box the table scrolls in: the virtual grid's own box, if it has one.
const FILL_CONTAINER_SELECTOR =
	'[data-slot="data-grid-table-scroll"], [data-slot="scroll-area-viewport"]'

/**
 * The width resizable columns leave empty in `measurementTarget`, which the fill column takes so
 * rows reach the container's edge. The first time there is spare width, an `autoSize` column absorbs it.
 */
function useDataGridFillWidth(measurementTarget: HTMLElement | null) {
	const { props, table } = useDataGrid()
	const didApplyAutoSizeColumnRef = useRef<string | null>(null)
	const [containerWidth, setContainerWidth] = useState(0)
	const fillWidth =
		props.tableLayout?.columnsResizable && containerWidth > 0
			? Math.max(0, containerWidth - table.getTotalSize())
			: 0
	const autoSizeColumnId = table
		.getVisibleLeafColumns()
		.find((column) => column.columnDef.meta?.autoSize && column.getCanResize())?.id

	useLayoutEffect(() => {
		if (!measurementTarget || !props.tableLayout?.columnsResizable) {
			setContainerWidth(0)
			return
		}

		const syncContainerWidth = () => {
			setContainerWidth(measurementTarget.clientWidth)
		}

		syncContainerWidth()

		if (typeof ResizeObserver === 'undefined') return

		const observer = new ResizeObserver(syncContainerWidth)
		observer.observe(measurementTarget)

		return () => {
			observer.disconnect()
		}
	}, [props.tableLayout?.columnsResizable, measurementTarget])

	useLayoutEffect(() => {
		if (!props.tableLayout?.columnsResizable) return
		if (!autoSizeColumnId || fillWidth <= 0) return
		if (didApplyAutoSizeColumnRef.current === autoSizeColumnId) return

		const autoSizeColumn = table.getColumn(autoSizeColumnId)
		if (!autoSizeColumn) return

		didApplyAutoSizeColumnRef.current = autoSizeColumnId
		table.setColumnSizing((old) => ({
			...old,
			[autoSizeColumnId]: (old[autoSizeColumnId] ?? autoSizeColumn.getSize()) + fillWidth
		}))
	}, [autoSizeColumnId, fillWidth, props.tableLayout?.columnsResizable, table])

	return fillWidth
}

function DataGridTableViewport({
	children,
	className,
	viewportRef,
	style
}: {
	children: ReactNode
	className?: string
	viewportRef?: Ref<HTMLDivElement>
	style?: CSSProperties
}) {
	const { props, table } = useDataGrid()
	const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null)
	const handleViewportRef = useCallback(
		(node: HTMLDivElement | null) => {
			setViewportElement(node)
			assignRef(viewportRef, node)
		},
		[viewportRef]
	)
	const measurementTarget = viewportElement
		? ((viewportElement.closest(FILL_CONTAINER_SELECTOR) as HTMLElement | null) ??
			viewportElement.parentElement ??
			viewportElement)
		: null
	const fillWidth = useDataGridFillWidth(measurementTarget)

	return (
		<div
			data-slot='data-grid-table-viewport'
			ref={handleViewportRef}
			className={cn('relative min-w-full align-top', className)}
			style={{
				...(props.tableLayout?.columnsResizable
					? {
							width: `calc(${table.getTotalSize()}px + var(--data-grid-fill-size, 0px))`,
							['--data-grid-fill-size' as string]: `${fillWidth}px`
						}
					: undefined),
				...style
			}}>
			{children}
			<DataGridTableResizeIndicator viewportElement={viewportElement} />
		</div>
	)
}

function DataGridTableHead({
	children,
	ref
}: {
	children: ReactNode
	/** The windowed grid measures the header to size its body. */
	ref?: Ref<HTMLTableSectionElement>
}) {
	const { props } = useDataGrid()

	return (
		<thead
			ref={ref}
			className={cn(
				props.tableClassNames?.header,
				props.tableLayout?.headerSticky && props.tableClassNames?.headerSticky
			)}>
			{children}
		</thead>
	)
}

function DataGridTableHeadRow({
	children,
	rowId,
	ariaRowIndex
}: {
	children: ReactNode
	rowId: string
	ariaRowIndex?: number
}) {
	const { props } = useDataGrid()

	return (
		<tr
			data-row-id={rowId}
			aria-rowindex={ariaRowIndex}
			className={cn(
				props.tableLayout?.headerBorder && '[&>th]:border-b',
				props.tableLayout?.cellBorder && '*:last:border-e-0',
				props.tableLayout?.stripped && 'bg-transparent',
				props.tableLayout?.headerBackground === false && 'bg-transparent',
				props.tableClassNames?.headerRow
			)}>
			{children}
		</tr>
	)
}

function DataGridTableHeadRowCell<TData extends RowData>({
	children,
	header,
	dndRef,
	dndStyle,
	ariaColIndex
}: {
	children: ReactNode
	header: Header<DataGridFeatures, TData, unknown>
	dndRef?: Ref<HTMLTableCellElement>
	dndStyle?: CSSProperties
	/** Set by the windowed grid, which announces column positions. */
	ariaColIndex?: number
}) {
	const { props } = useDataGrid()

	const { column } = header
	const sorted = column.getIsSorted()
	const isPinned = column.getIsPinned()
	const isFirstLeftPinned = isPinned === 'start' && column.getIsFirstColumn('start')
	const isLastLeftPinned = isPinned === 'start' && column.getIsLastColumn('start')
	const isFirstRightPinned = isPinned === 'end' && column.getIsFirstColumn('end')
	const isLastRightPinned = isPinned === 'end' && column.getIsLastColumn('end')
	const isLastVisibleColumn =
		column.getIndex() === header.getContext().table.getVisibleLeafColumns().length - 1
	const headerCellSpacing = headerCellSpacingVariants({
		size: props.tableLayout?.dense ? 'dense' : 'default'
	})

	return (
		<th
			ref={dndRef}
			aria-colindex={ariaColIndex}
			aria-sort={
				sorted === 'asc'
					? 'ascending'
					: sorted === 'desc'
						? 'descending'
						: column.getCanSort()
							? 'none'
							: undefined
			}
			style={{
				...(props.tableLayout?.width === 'fixed' &&
					!props.tableLayout?.columnsResizable && {
						width: header.getSize()
					}),
				...(props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					getPinningStyles(column)),
				...(props.tableLayout?.columnsResizable && {
					width: `calc(var(--header-${header.id}-size) * 1px)`
				}),
				...(dndStyle ? dndStyle : null)
			}}
			data-pinned={isPinned || undefined}
			data-outer-pinned-col={
				isFirstLeftPinned ? 'start' : isLastRightPinned ? 'end' : undefined
			}
			data-last-col={isLastLeftPinned ? 'start' : isFirstRightPinned ? 'end' : undefined}
			className={cn(
				'text-foreground relative h-10 text-left align-middle font-medium rtl:text-right [&:has([role=checkbox])]:pe-0',
				headerCellSpacing,
				props.tableLayout?.headerBackground && 'bg-muted',
				props.tableLayout?.cellBorder && 'border-e',
				props.tableLayout?.columnsResizable &&
					column.getCanResize() &&
					(isPinned && props.tableLayout?.columnsPinnable
						? 'overflow-hidden'
						: 'overflow-visible'),
				props.tableLayout?.columnsResizable &&
					column.getCanResize() &&
					isLastVisibleColumn &&
					'pe-8',
				props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					cn(
						'data-pinned:bg-muted data-outer-pinned-col:bg-clip-padding data-pinned:isolate',
						'[&[data-pinned=start][data-last-col=start]]:shadow-[inset_-1px_0_0_0_var(--border)] [&[data-pinned=end]:last-child_div.cursor-col-resize:last-child]:opacity-0 [&[data-pinned=end][data-last-col=end]]:shadow-[inset_1px_0_0_0_var(--border)]',
						'[&:not([data-pinned]):has(+[data-pinned])_div.cursor-col-resize:last-child]:opacity-0 [&[data-last-col=start]_div.cursor-col-resize:last-child]:opacity-0'
					),
				header.column.columnDef.meta?.headerClassName,
				column.getIndex() === 0 ||
					column.getIndex() === (header.headerGroup?.headers.length ?? 0) - 1
					? props.tableClassNames?.edgeCell
					: ''
			)}>
			{children}
		</th>
	)
}

function DataGridTableHeadRowCellResize<TData extends RowData>({
	header
}: {
	header: Header<DataGridFeatures, TData, unknown>
}) {
	const { props, table } = useDataGrid<TData>()
	const { column } = header
	// Pinning state alone doesn't make a column sticky; without columnsPinnable it keeps its divider.
	const isPinned = props.tableLayout?.columnsPinnable ? column.getIsPinned() : false
	const isLastVisibleColumn =
		column.getIndex() === header.getContext().table.getVisibleLeafColumns().length - 1
	const isResizeModeOnEnd =
		(props.tableLayout?.columnsResizeMode ?? table.options.columnResizeMode) === 'onEnd'

	const handleMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
		event.preventDefault()
		event.stopPropagation()

		if (isResizeModeOnEnd) {
			startDataGridColumnResizeOnEnd(event, header, table)
			return
		}

		header.getResizeHandler()(event)
	}

	const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
		event.preventDefault()
		event.stopPropagation()

		if (isResizeModeOnEnd) {
			startDataGridColumnResizeOnEnd(event, header, table)
			return
		}

		header.getResizeHandler()(event)
	}

	return (
		<div
			{...{
				onDoubleClick: () => column.resetSize(),
				onMouseDown: handleMouseDown,
				onTouchStart: handleTouchStart,
				className: cn(
					'absolute top-0 h-full cursor-col-resize user-select-none touch-none z-10 flex',
					isLastVisibleColumn
						? 'end-0 w-5 justify-end before:hidden'
						: isPinned
							? 'end-0 w-5 justify-end before:hidden'
							: '-end-2 w-5 justify-center before:absolute before:inset-y-0 before:w-px before:-translate-x-px before:bg-border',
					column.getIsResizing() &&
						(isResizeModeOnEnd
							? 'opacity-100'
							: isLastVisibleColumn
								? 'before:absolute before:end-0 before:block before:inset-y-0 before:w-0.5 before:bg-primary opacity-100'
								: 'before:block before:bg-primary before:w-0.5 opacity-100')
				)
			}}
		/>
	)
}

function DataGridTableResizeIndicator({
	viewportElement
}: {
	viewportElement: HTMLDivElement | null
}) {
	const { props, table } = useDataGrid()
	const columnResizing = table.state.columnResizing
	const resizingColumnId = columnResizing.isResizingColumn
	const resizeMode =
		props.tableLayout?.columnsResizeMode ?? table.options.columnResizeMode

	if (
		!props.tableLayout?.columnsResizable ||
		resizeMode !== 'onEnd' ||
		!resizingColumnId
	) {
		return null
	}

	const resizingHeader = table
		.getFlatHeaders()
		.find(
			(header) => header.column.id === resizingColumnId || header.id === resizingColumnId
		)

	if (!resizingHeader) return null

	const deltaOffset = columnResizing.deltaOffset ?? 0
	const headerHeight =
		viewportElement
			?.querySelector('[data-slot="data-grid-table"] thead')
			?.getBoundingClientRect().height ?? 0
	const indicatorLeft =
		typeof columnResizing.startOffset === 'number' && viewportElement
			? columnResizing.startOffset - viewportElement.getBoundingClientRect().left
			: resizingHeader.getStart() + resizingHeader.getSize()

	return (
		<div
			aria-hidden='true'
			className='pointer-events-none absolute inset-y-0 z-20'
			style={{
				left: indicatorLeft,
				transform: `translateX(${deltaOffset}px)`
			}}>
			<div className='bg-primary/85 absolute inset-y-0 left-0 w-px -translate-x-1/2' />
			<div
				className='bg-primary rounded-b-sm absolute top-0 left-0 -translate-x-1/2 shadow-xs'
				style={{
					width: 5,
					height: Math.max(headerHeight, 6)
				}}
			/>
		</div>
	)
}

function DataGridTableRowSpacer() {
	return (
		<tbody
			aria-hidden='true'
			className='h-2'
			data-slot='data-grid-table-body-spacer'></tbody>
	)
}

function DataGridTableBody({ children }: { children: ReactNode }) {
	const { props } = useDataGrid()

	return (
		<tbody
			data-slot='data-grid-table-body'
			className={cn(
				props.tableLayout?.rowRounded && '[&_td:first-child]:rounded-l-lg',
				props.tableLayout?.rowRounded && '[&_td:last-child]:rounded-r-lg',
				props.tableClassNames?.body
			)}>
			{children}
		</tbody>
	)
}

function DataGridTableFoot({ children }: { children: ReactNode }) {
	const { props } = useDataGrid()
	return (
		<tfoot data-slot='data-grid-table-foot' className={cn(props.tableClassNames?.footer)}>
			{children}
		</tfoot>
	)
}

function DataGridTableFootRow({ children }: { children: ReactNode }) {
	const { props } = useDataGrid()
	const footRowBottomBorderClasses = '[&:not(:last-child)>td]:border-b'

	return (
		<tr
			data-slot='data-grid-table-foot-row'
			className={cn(
				props.tableLayout?.footerBackground && 'bg-muted/40 dark:bg-background',
				props.tableLayout?.rowBorder && footRowBottomBorderClasses,
				props.tableLayout?.cellBorder && '*:last:border-e-0'
			)}>
			{children}
			<DataGridTableFillFootCell />
		</tr>
	)
}

function DataGridTableFootRowCell({
	children,
	colSpan,
	className
}: {
	children?: ReactNode
	colSpan?: number
	className?: string
}) {
	const { props } = useDataGrid()
	const spacing = footerCellSpacingVariants({
		size: props.tableLayout?.dense ? 'dense' : 'default'
	})
	return (
		<td
			colSpan={colSpan}
			className={cn(
				'text-secondary-foreground/80 align-middle font-medium',
				spacing,
				props.tableLayout?.footerBackground && 'bg-muted/40 dark:bg-background',
				props.tableLayout?.cellBorder && 'border-e',
				className
			)}>
			{children}
		</td>
	)
}

function DataGridTableBodyRowSkeleton({ children }: { children: ReactNode }) {
	const { table, props } = useDataGrid()

	return (
		<tr
			className={cn(
				'hover:bg-accent/50 data-[state=selected]:bg-accent/70',
				props.onRowClick && 'cursor-pointer',
				!props.tableLayout?.stripped &&
					props.tableLayout?.rowBorder &&
					'border-border border-b [&:not(:last-child)>td]:border-b',
				props.tableLayout?.cellBorder && '*:last:border-e-0',
				props.tableLayout?.stripped &&
					'odd:bg-muted/90 odd:hover:bg-muted hover:bg-transparent',
				table.options.enableRowSelection && '*:first:relative',
				props.tableClassNames?.bodyRow
			)}>
			{children}
		</tr>
	)
}

function DataGridTableBodyRowSkeletonCell<TData extends RowData>({
	children,
	column
}: {
	children: ReactNode
	column: Column<DataGridFeatures, TData>
}) {
	const { props, table } = useDataGrid()
	const bodyCellSpacing = bodyCellSpacingVariants({
		size: props.tableLayout?.dense ? 'dense' : 'default'
	})

	return (
		<td
			style={
				props.tableLayout?.columnsResizable
					? { width: `calc(var(--col-${column.id}-size) * 1px)` }
					: undefined
			}
			className={cn(
				'align-middle',
				bodyCellSpacing,
				props.tableLayout?.cellBorder && 'border-e',
				props.tableLayout?.columnsResizable && column.getCanResize() && 'truncate',
				column.columnDef.meta?.cellClassName,
				props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					'data-pinned:bg-background data-pinned:isolate [&[data-pinned=start][data-last-col=start]]:shadow-[inset_-1px_0_0_0_var(--border)] [&[data-pinned=end][data-last-col=end]]:shadow-[inset_1px_0_0_0_var(--border)]',
				column.getIndex() === 0 ||
					column.getIndex() === table.getVisibleFlatColumns().length - 1
					? props.tableClassNames?.edgeCell
					: ''
			)}>
			{children}
		</td>
	)
}

function DataGridTableBodyRow<TData extends RowData>({
	children,
	row,
	pinnedBoundary,
	rowRef,
	dndRef,
	dndStyle
}: {
	children: ReactNode
	row: Row<DataGridFeatures, TData>
	pinnedBoundary?: DataGridTablePinnedBoundary
	rowRef?: Ref<HTMLTableRowElement>
	dndRef?: Ref<HTMLTableRowElement>
	dndStyle?: CSSProperties
}) {
	const { props, table } = useDataGrid()
	const isRowPinned = row.getIsPinned()

	const bodyRowBottomBorderClasses =
		'[&:not(:last-child)>td]:border-b [tbody:has(+tfoot)_&:last-child>td]:border-b [*:has(>[data-slot=data-grid]+[data-slot=data-grid-pagination])_[data-slot=data-grid]_&:last-child>td]:border-b'

	return (
		<tr
			ref={(node) => {
				assignRef(rowRef, node)
				assignRef(dndRef, node)
			}}
			style={{ ...(dndStyle ? dndStyle : null) }}
			data-row-id={row.id}
			data-depth={row.depth || undefined}
			data-state={
				table.options.enableRowSelection && row.getIsSelected() ? 'selected' : undefined
			}
			data-row-pinned={isRowPinned || undefined}
			data-row-pinned-boundary={pinnedBoundary}
			tabIndex={props.onRowClick ? 0 : undefined}
			aria-label={
				props.onRowClick
					? (props.getRowAriaLabel?.(row.original) ?? 'Open row details')
					: undefined
			}
			onClick={() => props.onRowClick && props.onRowClick(row.original)}
			onKeyDown={(event) => {
				if (!props.onRowClick || (event.key !== 'Enter' && event.key !== ' ')) return
				event.preventDefault()
				props.onRowClick(row.original)
			}}
			className={cn(
				'hover:bg-accent/50 data-[state=selected]:bg-accent/70',
				props.onRowClick &&
					'cursor-pointer focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50',
				!props.tableLayout?.stripped &&
					props.tableLayout?.rowBorder &&
					bodyRowBottomBorderClasses,
				props.tableLayout?.cellBorder &&
					`*:last:border-e-0 ${bodyRowBottomBorderClasses}`,
				props.tableLayout?.stripped &&
					'odd:bg-muted/90 odd:hover:bg-muted hover:bg-transparent',
				table.options.enableRowSelection && '*:first:relative',
				props.tableLayout?.rowsPinnable && isRowPinned && 'bg-muted/30 hover:bg-muted/50',
				pinnedBoundary === 'top' && '[&>td]:shadow-[0_2px_0_rgba(0,0,0,0.03)]',
				pinnedBoundary === 'bottom' && '[&>td]:shadow-[0_2px_0_rgba(0,0,0,0.03)]',
				props.tableClassNames?.bodyRow
			)}>
			{children}
		</tr>
	)
}

function DataGridTableBodyRowExpandded<TData extends RowData>({
	row
}: {
	row: Row<DataGridFeatures, TData>
}) {
	const { props, table } = useDataGrid()
	const renderExpandedContent = table
		.getAllColumns()
		.find((column) => column.columnDef.meta?.expandedContent)?.columnDef
		.meta?.expandedContent

	if (!renderExpandedContent) return null

	const bodyRowBottomBorderClasses =
		'[&:not(:last-child)>td]:border-b [tbody:has(+tfoot)_&:last-child>td]:border-b [*:has(>[data-slot=data-grid]+[data-slot=data-grid-pagination])_[data-slot=data-grid]_&:last-child>td]:border-b'

	return (
		<tr
			data-slot='data-grid-table-row-expanded'
			className={cn(props.tableLayout?.rowBorder && bodyRowBottomBorderClasses)}>
			<td
				colSpan={
					getDataGridTableOrderedVisibleCells(row).length +
					(props.tableLayout?.columnsResizable ? 1 : 0)
				}>
				{renderExpandedContent(row.original)}
			</td>
		</tr>
	)
}

function DataGridTableBodyRowCell<TData extends RowData>({
	children,
	cell,
	dndRef,
	dndStyle,
	cellProps
}: {
	children: ReactNode
	cell: Cell<DataGridFeatures, TData, unknown>
	dndRef?: Ref<HTMLTableCellElement>
	dndStyle?: CSSProperties
	/** Grid-cell attributes (role, `aria-colindex`, roving `tabIndex`) from the windowed grid. */
	cellProps?: TdHTMLAttributes<HTMLTableCellElement>
}) {
	const { props } = useDataGrid()

	const { column, row } = cell
	const isPinned = column.getIsPinned()
	const isLastLeftPinned = isPinned === 'start' && column.getIsLastColumn('start')
	const isFirstRightPinned = isPinned === 'end' && column.getIsFirstColumn('end')
	const bodyCellSpacing = bodyCellSpacingVariants({
		size: props.tableLayout?.dense ? 'dense' : 'default'
	})

	return (
		<td
			{...cellProps}
			ref={dndRef}
			style={{
				...(props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					getPinningStyles(column)),
				...(props.tableLayout?.columnsResizable && {
					width: `calc(var(--col-${column.id}-size) * 1px)`
				}),
				...(dndStyle ? dndStyle : null)
			}}
			data-pinned={isPinned || undefined}
			data-last-col={isLastLeftPinned ? 'start' : isFirstRightPinned ? 'end' : undefined}
			className={cn(
				'align-middle',
				bodyCellSpacing,
				props.tableLayout?.cellBorder && 'border-e',
				props.tableLayout?.columnsResizable && column.getCanResize() && 'truncate',
				cell.column.columnDef.meta?.cellClassName,
				props.tableLayout?.columnsPinnable &&
					column.getCanPin() &&
					cn(
						'data-pinned:bg-background data-pinned:isolate',
						'[&[data-pinned=start][data-last-col=start]]:shadow-[inset_-1px_0_0_0_var(--border)]',
						'[&[data-pinned=end][data-last-col=end]]:shadow-[inset_1px_0_0_0_var(--border)]'
					),
				column.getIndex() === 0 || column.getIndex() === row.getVisibleCells().length - 1
					? props.tableClassNames?.edgeCell
					: ''
			)}>
			{children}
		</td>
	)
}

function DataGridTableRenderedRow<TData extends RowData>({
	row,
	pinnedBoundary,
	rowRef
}: {
	row: Row<DataGridFeatures, TData>
	pinnedBoundary?: DataGridTablePinnedBoundary
	rowRef?: Ref<HTMLTableRowElement>
}) {
	const { props, table } = useDataGrid()
	const leftVisibleCells = row.getStartVisibleCells()
	const centerVisibleCells = row.getCenterVisibleCells()
	const rightVisibleCells = row.getEndVisibleCells()
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	return (
		<Fragment>
			<DataGridTableBodyRow row={row} pinnedBoundary={pinnedBoundary} rowRef={rowRef}>
				{[...leftVisibleCells, ...centerVisibleCells].map(
					(cell: Cell<DataGridFeatures, TData, unknown>) => (
						<DataGridTableBodyRowCell cell={cell} key={cell.id}>
							{flexRender(cell.column.columnDef.cell, cell.getContext())}
						</DataGridTableBodyRowCell>
					)
				)}
				{props.tableLayout?.columnsResizable && hasRightPinnedColumns ? (
					<DataGridTableFillBodyCell />
				) : null}
				{rightVisibleCells.map((cell: Cell<DataGridFeatures, TData, unknown>) => (
					<DataGridTableBodyRowCell cell={cell} key={cell.id}>
						{flexRender(cell.column.columnDef.cell, cell.getContext())}
					</DataGridTableBodyRowCell>
				))}
				{props.tableLayout?.columnsResizable && !hasRightPinnedColumns ? (
					<DataGridTableFillBodyCell />
				) : null}
			</DataGridTableBodyRow>
			{row.getIsExpanded() && <DataGridTableBodyRowExpandded row={row} />}
		</Fragment>
	)
}

function DataGridTableEmpty() {
	const { table, props } = useDataGrid()
	const visibleColumnCount =
		getDataGridTableOrderedVisibleColumns(table).length +
		(props.tableLayout?.columnsResizable ? 1 : 0)

	return (
		<tr>
			<td
				colSpan={Math.max(visibleColumnCount, 1)}
				className='text-muted-foreground py-6 text-center text-sm'>
				{props.emptyMessage || 'No data available'}
			</td>
		</tr>
	)
}

function DataGridTableLoader() {
	const { props } = useDataGrid()

	return (
		<div className='absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'>
			<div className='text-muted-foreground bg-card rounded-lg flex items-center gap-2 border px-4 py-2 text-sm leading-none font-medium'>
				<Spinner size='5' className='opacity-60' />
				{props.loadingMessage || 'Loading...'}
			</div>
		</div>
	)
}

function DataGridTableRowPin<TData extends RowData>({
	row
}: {
	row: Row<DataGridFeatures, TData>
}) {
	const isPinned = row.getIsPinned()

	return (
		<button
			type='button'
			aria-label={isPinned ? 'Unpin row' : 'Pin row'}
			onClick={() => {
				if (isPinned) {
					row.pin(false)
				} else {
					row.pin('top')
				}
			}}
			className={cn(
				'text-muted-foreground hover:text-foreground rounded-md inline-flex size-7 items-center justify-center transition-colors',
				isPinned && 'text-primary hover:text-primary/80'
			)}>
			{isPinned ? (
				<svg
					xmlns='http://www.w3.org/2000/svg'
					width='16'
					height='16'
					viewBox='0 0 24 24'
					fill='currentColor'
					stroke='none'>
					<path d='M16 2l4.585 4.586-2.122 2.121L17.05 7.293l-3.535 3.536 1.413 5.658-2.12 2.121-4.244-4.243L4.322 18.6l-1.414-1.41 4.242-4.244-4.243-4.243 2.122-2.121 5.656 1.414 3.536-3.536-1.414-1.414z' />
				</svg>
			) : (
				<svg
					xmlns='http://www.w3.org/2000/svg'
					width='16'
					height='16'
					viewBox='0 0 24 24'
					fill='none'
					stroke='currentColor'
					strokeWidth='2'
					strokeLinecap='round'
					strokeLinejoin='round'>
					<line x1='12' y1='17' x2='12' y2='22' />
					<path d='M5 17h14v-1.76a2 2 0 00-1.11-1.79l-1.78-.9A2 2 0 0115 10.76V6h1a2 2 0 000-4H8a2 2 0 000 4h1v4.76a2 2 0 01-1.11 1.79l-1.78.9A2 2 0 005 15.24z' />
				</svg>
			)}
		</button>
	)
}

function DataGridTableRowSelect<TData extends RowData>({
	row
}: {
	row: Row<DataGridFeatures, TData>
}) {
	return (
		<>
			<div
				className={cn(
					'bg-primary absolute inset-s-0 top-0 bottom-0 hidden w-[2px]',
					row.getIsSelected() && 'block'
				)}></div>
			<Checkbox
				checked={row.getIsSelected()}
				onCheckedChange={(value) => row.toggleSelected(!!value)}
				aria-label='Select row'
				className='align-[inherit]'
			/>
		</>
	)
}

function DataGridTableRowSelectAll() {
	const { table, recordCount, isLoading } = useDataGrid()

	const isAllSelected = table.getIsAllPageRowsSelected()
	const isSomeSelected = table.getIsSomePageRowsSelected()

	return (
		<Checkbox
			checked={isAllSelected}
			indeterminate={isSomeSelected && !isAllSelected}
			disabled={isLoading || recordCount === 0}
			onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
			aria-label='Select all'
			className='align-[inherit]'
		/>
	)
}

function DataGridTableRowExpand<TData extends RowData>({
	row,
	indent = 20,
	rowLabel,
	className,
	children
}: {
	row: Row<DataGridFeatures, TData>
	indent?: number
	rowLabel?: string
	className?: string
	children?: ReactNode
}) {
	const { props } = useDataGrid()
	const isExpanded = row.getIsExpanded()
	const controlSize = props.tableLayout?.dense ? 'icon-xs' : 'icon-sm'

	return (
		<span
			data-slot='data-grid-table-row-expand'
			style={getDataGridTreeIndentStyle(row, indent)}
			className={cn(
				'inline-flex shrink-0 items-center ps-(--data-grid-tree-padding) align-middle',
				className
			)}>
			{row.getCanExpand() ? (
				<Button
					type='button'
					variant='ghost-muted'
					size={controlSize}
					aria-expanded={isExpanded}
					aria-label={`${isExpanded ? 'Collapse' : 'Expand'}${rowLabel ? ` ${rowLabel}` : ' row'}`}
					onClick={(event) => {
						event.stopPropagation()
						row.toggleExpanded()
					}}>
					{children ?? (
						<svg
							xmlns='http://www.w3.org/2000/svg'
							width='16'
							height='16'
							viewBox='0 0 24 24'
							fill='none'
							stroke='currentColor'
							strokeWidth='2'
							strokeLinecap='round'
							strokeLinejoin='round'
							aria-hidden='true'
							className='transition-transform duration-200 in-aria-[expanded=false]:-rotate-90 rtl:in-aria-[expanded=false]:rotate-90'>
							<path d='m6 9 6 6 6-6' />
						</svg>
					)}
				</Button>
			) : (
				<span aria-hidden='true' className='w-2 shrink-0' />
			)}
		</span>
	)
}

/** The loading skeleton's rows, one per expected row, in the visible columns. */
function DataGridTableSkeletonRows<TData extends RowData>({
	table,
	rowCount,
	placeholder = null
}: {
	table: DataGridTableInstance<TData>
	rowCount: number
	/** A cell's content when its column sets no `meta.skeleton`. */
	placeholder?: ReactNode
}) {
	const { props } = useDataGrid()
	const leftVisibleColumns = table.getStartVisibleLeafColumns()
	const centerVisibleColumns = table.getCenterVisibleLeafColumns()
	const rightVisibleColumns = table.getEndVisibleLeafColumns()
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	return (
		<>
			{Array.from({ length: rowCount }).map((_, rowIndex) => (
				<DataGridTableBodyRowSkeleton key={rowIndex}>
					{[...leftVisibleColumns, ...centerVisibleColumns].map((column) => (
						<DataGridTableBodyRowSkeletonCell column={column} key={column.id}>
							{column.columnDef.meta?.skeleton ?? placeholder}
						</DataGridTableBodyRowSkeletonCell>
					))}
					{props.tableLayout?.columnsResizable && hasRightPinnedColumns ? (
						<DataGridTableFillBodyCell />
					) : null}
					{rightVisibleColumns.map((column) => (
						<DataGridTableBodyRowSkeletonCell column={column} key={column.id}>
							{column.columnDef.meta?.skeleton ?? placeholder}
						</DataGridTableBodyRowSkeletonCell>
					))}
					{props.tableLayout?.columnsResizable && !hasRightPinnedColumns ? (
						<DataGridTableFillBodyCell />
					) : null}
				</DataGridTableBodyRowSkeleton>
			))}
		</>
	)
}

function DataGridTableBodyRows<TData extends RowData>({
	table
}: {
	table: DataGridTableInstance<TData>
}) {
	const { isLoading, props } = useDataGrid()
	const pagination = table.state.pagination

	if (isLoading && props.loadingMode === 'skeleton' && pagination?.pageSize)
		return <DataGridTableSkeletonRows table={table} rowCount={pagination.pageSize} />

	if (isLoading && props.loadingMode === 'spinner') {
		return (
			<tr>
				<td colSpan={table.getVisibleFlatColumns().length} className='p-8'>
					<div className='flex items-center justify-center'>
						<svg
							className='text-muted-foreground mr-3 -ml-1 h-5 w-5 animate-spin'
							xmlns='http://www.w3.org/2000/svg'
							fill='none'
							viewBox='0 0 24 24'>
							<circle
								className='opacity-25'
								cx='12'
								cy='12'
								r='10'
								stroke='currentColor'
								strokeWidth='4'></circle>
							<path
								className='opacity-75'
								fill='currentColor'
								d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'></path>
						</svg>
						{props.loadingMessage || 'Loading...'}
					</div>
				</td>
			</tr>
		)
	}

	const resolvedRows = getDataGridTableResolvedRows(
		table,
		props.tableLayout?.rowsPinnable
	)

	if (!resolvedRows.length) return <DataGridTableEmpty />

	return (
		<>
			{resolvedRows.map(({ row, pinnedBoundary }) => (
				<DataGridTableRenderedRow
					key={row.id}
					row={row}
					pinnedBoundary={pinnedBoundary}
				/>
			))}
		</>
	)
}

/**
 * Memoized body rows: skip re-renders during active column resize.
 * Column widths update via CSS variables on the <table> element,
 * so the browser handles width changes without React re-renders.
 */
const MemoizedDataGridTableBodyRows = memo(
	DataGridTableBodyRows,
	(_prev, next) => !!next.table.state.columnResizing.isResizingColumn
) as typeof DataGridTableBodyRows

function DataGridTableHeader() {
	const { table, props } = useDataGrid()
	const mergedHeaderGroups = getDataGridTableMergedHeaderGroups(table)
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	return (
		<DataGridTableViewport>
			<DataGridTableBase>
				<DataGridTableHead>
					{mergedHeaderGroups.map((headerGroup) => {
						return (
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
						)
					})}
				</DataGridTableHead>
			</DataGridTableBase>
		</DataGridTableViewport>
	)
}

function DataGridTable({
	footerContent,
	renderHeader = true
}: {
	footerContent?: ReactNode
	renderHeader?: boolean
}) {
	const { table, props } = useDataGrid()
	const mergedHeaderGroups = getDataGridTableMergedHeaderGroups(table)
	const hasRightPinnedColumns = hasDataGridTableRightPinnedColumns(table)

	return (
		<DataGridTableViewport>
			<DataGridTableBase>
				{renderHeader && (
					<DataGridTableHead>
						{mergedHeaderGroups.map((headerGroup) => {
							return (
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
													{props.tableLayout?.columnsResizable &&
														column.getCanResize() && (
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
													{props.tableLayout?.columnsResizable &&
														column.getCanResize() && (
															<DataGridTableHeadRowCellResize header={header} />
														)}
												</DataGridTableHeadRowCell>
											)
										})}
									{props.tableLayout?.columnsResizable && !hasRightPinnedColumns ? (
										<DataGridTableFillHeadCell />
									) : null}
								</DataGridTableHeadRow>
							)
						})}
					</DataGridTableHead>
				)}

				{renderHeader &&
					(props.tableLayout?.stripped || !props.tableLayout?.rowBorder) && (
						<DataGridTableRowSpacer />
					)}

				<DataGridTableBody>
					<MemoizedDataGridTableBodyRows table={table} />
				</DataGridTableBody>

				{footerContent && <DataGridTableFoot>{footerContent}</DataGridTableFoot>}
			</DataGridTableBase>
		</DataGridTableViewport>
	)
}

export {
	DataGridTable,
	DataGridTableBase,
	DataGridTableBody,
	DataGridTableBodyRow,
	DataGridTableBodyRowCell,
	DataGridTableBodyRowExpandded,
	DataGridTableRenderedRow,
	DataGridTableBodyRowSkeleton,
	DataGridTableBodyRowSkeletonCell,
	DataGridTableEmpty,
	DataGridTableFillBodyCell,
	DataGridTableFillHeadCell,
	DataGridTableFoot,
	DataGridTableFootRow,
	DataGridTableFootRowCell,
	DataGridTableHeader,
	DataGridTableHead,
	DataGridTableHeadRow,
	DataGridTableHeadRowCell,
	DataGridTableHeadRowCellResize,
	DataGridTableLoader,
	DataGridTableRowPin,
	DataGridTableRowExpand,
	DataGridTableRowSelect,
	DataGridTableRowSelectAll,
	DataGridTableRowSpacer,
	DataGridTableSkeletonRows,
	DataGridTableViewport,
	getDataGridTableMergedHeaderGroups,
	getDataGridTableOrderedVisibleColumns,
	getDataGridTreeIndentStyle,
	getPinningStyles,
	getDataGridTableResolvedRows,
	getDataGridTableRowSections,
	hasDataGridTableRightPinnedColumns,
	useDataGridFillWidth
}

export type { DataGridTablePinnedBoundary }
