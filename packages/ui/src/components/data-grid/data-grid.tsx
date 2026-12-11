import {
	type ReactNode,
	createContext,
	useContext,
	useEffect,
	useMemo,
	useRef
} from 'react'
import {
	columnFilteringFeature,
	columnOrderingFeature,
	columnPinningFeature,
	columnResizingFeature,
	columnSizingFeature,
	columnVisibilityFeature,
	createExpandedRowModel,
	createFilteredRowModel,
	createSortedRowModel,
	globalFilteringFeature,
	rowExpandingFeature,
	rowPaginationFeature,
	rowPinningFeature,
	rowSelectionFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	sortFn_alphanumericCaseSensitive,
	sortFn_basic,
	sortFn_datetime,
	sortFn_text,
	sortFn_textCaseSensitive,
	tableFeatures
} from '@tanstack/react-table'
import type {
	CellData,
	Column,
	ColumnFiltersState,
	ReactTable,
	RowData,
	SortingState,
	Table,
	TableFeatures
} from '@tanstack/react-table'
import { cn } from '../../lib/cn'

/* eslint-disable @typescript-eslint/no-unused-vars -- augmentation type params mirror the library's signature */
declare module '@tanstack/react-table' {
	interface ColumnMeta<
		in out TFeatures extends TableFeatures,
		in out TData extends RowData,
		TValue extends CellData = CellData
	> {
		headerTitle?: string
		headerClassName?: string
		cellClassName?: string
		skeleton?: ReactNode
		expandedContent?: (row: TData) => ReactNode
		autoSize?: boolean
	}
}
/* eslint-enable @typescript-eslint/no-unused-vars */

// v9 requires each table to declare its features up front. This registers the
// set v8 always had on, so a grid keeps every state slot and method the render
// path reads -- columnVisibilityFeature alone gates row.getVisibleCells().
export const dataGridFeatures = tableFeatures({
	columnVisibilityFeature,
	columnOrderingFeature,
	columnPinningFeature,
	columnSizingFeature,
	columnResizingFeature,
	columnFilteringFeature,
	globalFilteringFeature,
	rowSortingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	rowExpandingFeature,
	rowPinningFeature,
	sortedRowModel: createSortedRowModel(),
	filteredRowModel: createFilteredRowModel(),
	expandedRowModel: createExpandedRowModel(),
	// A string sortFn resolves against this map alone, and sortFn: 'auto'
	// infers a name from the first row's value, so a partial map makes auto
	// sorting fall back on ordinary string columns.
	sortFns: {
		alphanumeric: sortFn_alphanumeric,
		alphanumericCaseSensitive: sortFn_alphanumericCaseSensitive,
		basic: sortFn_basic,
		datetime: sortFn_datetime,
		text: sortFn_text,
		textCaseSensitive: sortFn_textCaseSensitive
	}
})

export type DataGridFeatures = typeof dataGridFeatures

// TFeatures is invariant in v9, so an unresolved generic one collapses to a
// union including the bare core arm and no generic signature can reach
// getVisibleCells() and friends. Public components stay generic; the table is
// widened to this concrete type once, on the way into context.
export type DataGridTableInstance<TData extends RowData> = ReactTable<
	DataGridFeatures,
	TData
>

export function getColumnHeaderLabel<TData extends RowData, TValue>(
	column: Column<DataGridFeatures, TData, TValue>
): string {
	const meta = column.columnDef.meta as { headerTitle?: string } | undefined
	if (typeof meta?.headerTitle === 'string') return meta.headerTitle
	const defHeader = column.columnDef.header
	if (typeof defHeader === 'string') return defHeader
	return String(column.id)
}

export type DataGridApiFetchParams = {
	pageIndex: number
	pageSize: number
	sorting?: SortingState
	filters?: ColumnFiltersState
	searchQuery?: string
}

export type DataGridApiResponse<T> = {
	data: T[]
	empty: boolean
	pagination: {
		total: number
		page: number
	}
}

// Layout and messaging never depend on which TanStack features the consumer
// registered, so the context props stay feature-agnostic.
export type DataGridLayoutProps<TData extends object> = Omit<
	DataGridProps<TableFeatures, TData>,
	'table' | 'children'
>

export interface DataGridContextProps<TData extends object> {
	props: DataGridLayoutProps<TData>
	table: DataGridTableInstance<TData>
	recordCount: number
	isLoading: boolean
}

export type DataGridRequestParams = {
	pageIndex: number
	pageSize: number
	sorting?: SortingState
	columnFilters?: ColumnFiltersState
}

export interface DataGridProps<TFeatures extends TableFeatures, TData extends object> {
	className?: string
	table?: Table<TFeatures, TData>
	recordCount: number
	children?: ReactNode
	onRowClick?: (row: TData) => void
	getRowAriaLabel?: (row: TData) => string
	isLoading?: boolean
	loadingMode?: 'skeleton' | 'spinner'
	loadingMessage?: ReactNode | string
	fetchingMoreMessage?: ReactNode | string
	allRowsLoadedMessage?: ReactNode | string
	emptyMessage?: ReactNode | string
	tableLayout?: {
		dense?: boolean
		cellBorder?: boolean
		rowBorder?: boolean
		rowRounded?: boolean
		stripped?: boolean
		headerBackground?: boolean
		footerBackground?: boolean
		headerBorder?: boolean
		headerSticky?: boolean
		width?: 'auto' | 'fixed'
		columnsVisibility?: boolean
		columnsResizable?: boolean
		columnsResizeMode?: 'onChange' | 'onEnd'
		columnsPinnable?: boolean
		columnsMovable?: boolean
		columnsDraggable?: boolean
		rowsDraggable?: boolean
		rowsPinnable?: boolean
	}
	tableClassNames?: {
		base?: string
		header?: string
		headerRow?: string
		headerSticky?: string
		body?: string
		bodyRow?: string
		footer?: string
		edgeCell?: string
	}
}

const DataGridContext = createContext<
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	DataGridContextProps<any> | undefined
>(undefined)

// v9 declares TData invariant, so the default `any` no longer unifies with a
// concrete row type the way it did on v8 -- callers pass TData when the table,
// a row or a cell is handed to something typed against that row shape.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function useDataGrid<TData extends RowData = any>(): DataGridContextProps<TData> {
	const context = useContext(DataGridContext) as DataGridContextProps<TData> | undefined
	if (!context) {
		throw new Error('useDataGrid must be used within a DataGridProvider')
	}
	return context
}

function DataGridProvider<TData extends object>({
	children,
	table,
	...props
}: DataGridLayoutProps<TData> & {
	table: DataGridTableInstance<TData>
	children?: ReactNode
}) {
	const tableState = table.state
	const resolvedColumnsResizeMode = props.tableLayout?.columnsResizeMode ?? 'onEnd'

	// v9 re-creates the table wrapper on every state change, so depending on it
	// directly would bust the memo below on every resize tick -- exactly what it
	// exists to prevent. The getter still hands consumers the current instance.
	const tableRef = useRef(table)
	tableRef.current = table

	// Keep resize mode aligned with the DataGrid contract so consumer-level
	// useTable options cannot flip it back between drags. v9 makes
	// table.options readonly, so this goes through setOptions in an effect
	// rather than a render-phase mutation.
	const columnsResizable = props.tableLayout?.columnsResizable
	useEffect(() => {
		if (!columnsResizable) return
		if (table.options.columnResizeMode === resolvedColumnsResizeMode) return
		table.setOptions((old) => ({ ...old, columnResizeMode: resolvedColumnsResizeMode }))
	}, [table, columnsResizable, resolvedColumnsResizeMode])

	// Memoize context value so consumers don't re-render during column resize.
	// Column sizing state is intentionally excluded from deps -- CSS variables
	// on the <table> element handle width updates without React re-renders.
	const value = useMemo(
		() => ({
			props,
			get table() {
				return tableRef.current
			},
			recordCount: props.recordCount,
			isLoading: props.isLoading || false
		}),
		[
			props.recordCount,
			props.isLoading,
			props.loadingMode,
			props.loadingMessage,
			props.fetchingMoreMessage,
			props.allRowsLoadedMessage,
			props.emptyMessage,
			props.onRowClick,
			props.getRowAriaLabel,
			props.className,
			JSON.stringify(props.tableLayout),
			JSON.stringify(props.tableClassNames),
			tableState.sorting,
			tableState.pagination,
			tableState.columnFilters,
			tableState.rowSelection,
			tableState.expanded,
			tableState.columnVisibility,
			tableState.columnOrder,
			tableState.columnPinning,
			tableState.globalFilter
		]
	)

	return (
		// One React context serves every TData, but v9 declares both TFeatures
		// and TData invariant, so a DataGridContextProps<any> context cannot
		// accept a DataGridContextProps<TData> value structurally. The erasure
		// happens here and is undone by the TData generic on each consumer.
		<DataGridContext.Provider value={value as unknown as DataGridContextProps<TData>}>
			{children}
		</DataGridContext.Provider>
	)
}

function DataGrid<TFeatures extends TableFeatures, TData extends object>({
	children,
	table,
	...props
}: DataGridProps<TFeatures, TData>) {
	const defaultProps: Partial<DataGridProps<TFeatures, TData>> = {
		loadingMode: 'skeleton',
		tableLayout: {
			dense: false,
			cellBorder: false,
			rowBorder: true,
			rowRounded: false,
			stripped: false,
			headerSticky: false,
			headerBackground: false,
			footerBackground: false,
			headerBorder: true,
			width: 'fixed',
			columnsVisibility: false,
			columnsResizable: false,
			columnsResizeMode: 'onEnd',
			columnsPinnable: false,
			columnsMovable: false,
			columnsDraggable: false,
			rowsDraggable: false,
			rowsPinnable: false
		},
		tableClassNames: {
			base: '',
			header: '',
			headerRow: '',
			headerSticky: 'sticky top-0 z-15 bg-background/90 backdrop-blur-xs',
			body: '',
			bodyRow: '',
			footer: '',
			edgeCell: ''
		}
	}

	const mergedProps: DataGridProps<TFeatures, TData> = {
		...defaultProps,
		...props,
		tableLayout: {
			...defaultProps.tableLayout,
			...(props.tableLayout || {})
		},
		tableClassNames: {
			...defaultProps.tableClassNames,
			...(props.tableClassNames || {})
		}
	}

	if (!table) {
		throw new Error('DataGrid requires a "table" prop')
	}

	// The single widening point. Consumers own the TanStack core and may hand
	// over any feature bundle; internals need a concrete one to resolve the
	// feature-gated APIs they call, and v9's invariant TFeatures rules out
	// expressing that with a generic constraint.
	const internalTable = table as unknown as DataGridTableInstance<TData>
	const internalProps = mergedProps as unknown as DataGridLayoutProps<TData>

	return (
		<DataGridProvider table={internalTable} {...internalProps}>
			{children}
		</DataGridProvider>
	)
}

function DataGridContainer({
	children,
	className,
	border = true
}: {
	children: ReactNode
	className?: string
	border?: boolean
}) {
	return (
		<div
			data-slot='data-grid'
			className={cn(
				'w-full overflow-hidden',
				border && 'rounded-lg border border-border',
				className
			)}>
			{children}
		</div>
	)
}

export { useDataGrid, DataGridProvider, DataGrid, DataGridContainer }
