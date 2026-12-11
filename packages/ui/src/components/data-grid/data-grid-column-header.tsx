import { type HTMLAttributes, type ReactNode, memo, useMemo } from 'react'
import {
	ArrowDownIcon,
	ArrowLeftIcon,
	ArrowLeftToLineIcon,
	ArrowRightIcon,
	ArrowRightToLineIcon,
	ArrowUpIcon,
	CheckIcon,
	ChevronsUpDownIcon,
	PinOffIcon,
	Settings2Icon
} from 'lucide-react'
import type { Column, RowData } from '@tanstack/react-table'
import { cn } from '../../lib/cn'
import { Button } from '../button'
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger
} from '../dropdown-menu'
import { type DataGridFeatures, getColumnHeaderLabel, useDataGrid } from './data-grid'

interface DataGridColumnHeaderProps<
	TData extends RowData,
	TValue
> extends HTMLAttributes<HTMLDivElement> {
	column: Column<DataGridFeatures, TData, TValue>
	title?: string
	icon?: ReactNode
	pinnable?: boolean
	filter?: ReactNode
	visibility?: boolean
}

function DataGridColumnHeaderInner<TData extends RowData, TValue>({
	column,
	title,
	icon,
	className,
	filter,
	visibility = false
}: DataGridColumnHeaderProps<TData, TValue>) {
	const { isLoading, table, props, recordCount } = useDataGrid()
	const resolvedTitle = title ?? getColumnHeaderLabel(column)

	const columnOrder = table.state.columnOrder
	const columnVisibilityKey =
		props.tableLayout?.columnsVisibility && visibility
			? JSON.stringify(table.state.columnVisibility)
			: ''
	const isSorted = column.getIsSorted()
	const isPinned = column.getIsPinned()
	const canSort = column.getCanSort()
	const canPin = column.getCanPin()
	const canResize = column.getCanResize()

	const columnIndex = columnOrder.indexOf(column.id)
	const canMoveLeft = columnIndex > 0
	const canMoveRight = columnIndex < columnOrder.length - 1

	const handleSort = () => {
		if (isSorted === 'asc') {
			column.toggleSorting(true)
		} else if (isSorted === 'desc') {
			column.clearSorting()
		} else {
			column.toggleSorting(false)
		}
	}

	const headerLabelClassName = cn(
		'inline-flex h-full max-w-full min-w-0 items-center gap-1.5 text-sm font-normal text-secondary-foreground/80 [&_svg]:size-3.5 [&_svg]:opacity-60',
		className
	)
	// A long label ellipsizes inside its cell (the th can't clip: it hosts the resize handle). The full
	// label stays the button's accessible name; a `title` would repeat it and never shows when disabled.
	const titleLabel = (
		<span data-slot='data-grid-column-header-title' className='min-w-0 truncate'>
			{resolvedTitle}
		</span>
	)
	const headerButtonClassName = 'min-w-0 max-w-full shrink'

	const sortIcon =
		canSort &&
		(isSorted === 'desc' ? (
			<ArrowDownIcon className='size-3.25' aria-hidden='true' />
		) : isSorted === 'asc' ? (
			<ArrowUpIcon className='size-3.25' aria-hidden='true' />
		) : (
			<ChevronsUpDownIcon className='mt-px size-3.25' aria-hidden='true' />
		))

	const hasControls =
		props.tableLayout?.columnsMovable ||
		(props.tableLayout?.columnsVisibility && visibility) ||
		(props.tableLayout?.columnsPinnable && canPin) ||
		filter

	const menuItems = useMemo(() => {
		const items: ReactNode[] = []
		let hasPreviousSection = false

		if (filter) {
			items.push(
				<DropdownMenuGroup key='group-filter'>
					<DropdownMenuLabel key='filter'>{filter}</DropdownMenuLabel>
				</DropdownMenuGroup>
			)
			hasPreviousSection = true
		}

		if (canSort) {
			if (hasPreviousSection) {
				items.push(<DropdownMenuSeparator key='sep-sort' />)
			}
			items.push(
				<DropdownMenuItem
					key='sort-asc'
					onClick={() => {
						if (isSorted === 'asc') {
							column.clearSorting()
						} else {
							column.toggleSorting(false)
						}
					}}
					disabled={!canSort}>
					<ArrowUpIcon className='size-3.5!' />
					<span className='grow'>Asc</span>
					{isSorted === 'asc' && (
						<CheckIcon className='text-primary size-4 opacity-100!' />
					)}
				</DropdownMenuItem>,
				<DropdownMenuItem
					key='sort-desc'
					onClick={() => {
						if (isSorted === 'desc') {
							column.clearSorting()
						} else {
							column.toggleSorting(true)
						}
					}}
					disabled={!canSort}>
					<ArrowDownIcon className='size-3.5!' />
					<span className='grow'>Desc</span>
					{isSorted === 'desc' && (
						<CheckIcon className='text-primary size-4 opacity-100!' />
					)}
				</DropdownMenuItem>
			)
			hasPreviousSection = true
		}

		if (props.tableLayout?.columnsPinnable && canPin) {
			if (hasPreviousSection) {
				items.push(<DropdownMenuSeparator key='sep-pin' />)
			}
			items.push(
				<DropdownMenuItem
					key='pin-left'
					onClick={() => column.pin(isPinned === 'start' ? false : 'start')}>
					<ArrowLeftToLineIcon className='size-3.5!' aria-hidden='true' />
					<span className='grow'>Pin to left</span>
					{isPinned === 'start' && (
						<CheckIcon className='text-primary size-4 opacity-100!' />
					)}
				</DropdownMenuItem>,
				<DropdownMenuItem
					key='pin-right'
					onClick={() => column.pin(isPinned === 'end' ? false : 'end')}>
					<ArrowRightToLineIcon className='size-3.5!' aria-hidden='true' />
					<span className='grow'>Pin to right</span>
					{isPinned === 'end' && (
						<CheckIcon className='text-primary size-4 opacity-100!' />
					)}
				</DropdownMenuItem>
			)
			hasPreviousSection = true
		}

		if (props.tableLayout?.columnsMovable) {
			if (hasPreviousSection) {
				items.push(<DropdownMenuSeparator key='sep-move' />)
			}
			items.push(
				<DropdownMenuItem
					key='move-left'
					onClick={() => {
						if (columnIndex > 0) {
							const newOrder = [...columnOrder]
							const [movedColumn] = newOrder.splice(columnIndex, 1)
							newOrder.splice(columnIndex - 1, 0, movedColumn)
							table.setColumnOrder(newOrder)
						}
					}}
					disabled={!canMoveLeft || isPinned !== false}>
					<ArrowLeftIcon className='size-3.5!' aria-hidden='true' />
					<span>Move to Left</span>
				</DropdownMenuItem>,
				<DropdownMenuItem
					key='move-right'
					onClick={() => {
						if (columnIndex < columnOrder.length - 1) {
							const newOrder = [...columnOrder]
							const [movedColumn] = newOrder.splice(columnIndex, 1)
							newOrder.splice(columnIndex + 1, 0, movedColumn)
							table.setColumnOrder(newOrder)
						}
					}}
					disabled={!canMoveRight || isPinned !== false}>
					<ArrowRightIcon className='size-3.5!' aria-hidden='true' />
					<span>Move to Right</span>
				</DropdownMenuItem>
			)
			hasPreviousSection = true
		}

		if (props.tableLayout?.columnsVisibility && visibility) {
			if (hasPreviousSection) {
				items.push(<DropdownMenuSeparator key='sep-visibility' />)
			}
			items.push(
				<DropdownMenuSub key='visibility'>
					<DropdownMenuSubTrigger>
						<Settings2Icon className='size-3.5!' />
						<span>Columns</span>
					</DropdownMenuSubTrigger>
					<DropdownMenuSubContent side='right'>
						{table
							.getAllColumns()
							.filter((col) => col.getCanHide())
							.map((col) => (
								<DropdownMenuCheckboxItem
									key={col.id}
									checked={col.getIsVisible()}
									onSelect={(event) => event.preventDefault()}
									onCheckedChange={(value) => col.toggleVisibility(!!value)}>
									<span className='capitalize'>{getColumnHeaderLabel(col)}</span>
								</DropdownMenuCheckboxItem>
							))}
					</DropdownMenuSubContent>
				</DropdownMenuSub>
			)
		}

		return items
	}, [
		filter,
		canSort,
		isSorted,
		column,
		props.tableLayout?.columnsPinnable,
		props.tableLayout?.columnsMovable,
		props.tableLayout?.columnsVisibility,
		canPin,
		isPinned,
		canMoveLeft,
		canMoveRight,
		visibility,
		table,
		columnIndex,
		columnOrder,
		columnVisibilityKey
	])

	if (hasControls) {
		return (
			<div className='-ms-2 flex h-full min-w-0 items-center justify-between gap-1.5'>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant='ghost'
								size='xs'
								className={headerButtonClassName}
								disabled={isLoading || recordCount === 0}>
								{icon && icon}
								{titleLabel}
								{sortIcon}
							</Button>
						}
					/>
					<DropdownMenuContent align='start'>{menuItems}</DropdownMenuContent>
				</DropdownMenu>
				{props.tableLayout?.columnsPinnable && canPin && isPinned && (
					<Button
						size='icon-sm'
						variant='ghost'
						onClick={() => column.pin(false)}
						aria-label={`Unpin ${resolvedTitle} column`}
						title={`Unpin ${resolvedTitle} column`}>
						<PinOffIcon className='size-3.5! opacity-50!' aria-hidden='true' />
					</Button>
				)}
			</div>
		)
	}

	if (canSort || (props.tableLayout?.columnsResizable && canResize)) {
		return (
			<div className='-ms-2 flex h-full min-w-0 items-center'>
				<Button
					variant='ghost'
					size='xs'
					className={headerButtonClassName}
					disabled={isLoading || recordCount === 0}
					onClick={handleSort}>
					{icon && icon}
					{titleLabel}
					{sortIcon}
				</Button>
			</div>
		)
	}

	return (
		<div className={headerLabelClassName}>
			{icon && icon}
			{titleLabel}
		</div>
	)
}

const DataGridColumnHeader = memo(
	DataGridColumnHeaderInner
) as typeof DataGridColumnHeaderInner

export { DataGridColumnHeader, type DataGridColumnHeaderProps }
