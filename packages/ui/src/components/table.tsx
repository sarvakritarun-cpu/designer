/**
 * Redesigned Table (Figma UI Refresh).
 *
 * Separate from `src/components/ui/table.tsx` because the refresh removes the
 * default `select-text` cell behavior and checkbox translate offsets, while
 * changing header/cell text color and sizing. Existing table consumers can keep
 * their current interaction tuning until they opt in.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

function Table({
	className,
	wrapperClassName,
	...props
}: React.ComponentProps<'table'> & { wrapperClassName?: string }) {
	return (
		<div
			data-slot='table-container'
			className={cn('relative w-full overflow-x-auto', wrapperClassName)}>
			<table
				data-slot='table'
				className={cn(
					'w-full min-w-[356px] caption-bottom border-collapse text-sm',
					className
				)}
				{...props}
			/>
		</div>
	)
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
	return <thead data-slot='table-header' className={className} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
	return (
		<tbody
			data-slot='table-body'
			className={cn('[&_tr:last-child>*]:border-b', className)}
			{...props}
		/>
	)
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
	return (
		<tfoot
			data-slot='table-footer'
			className={cn('bg-muted/50 font-medium [&_td]:border-b-0', className)}
			{...props}
		/>
	)
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
	return (
		<tr
			data-slot='table-row'
			className={cn(
				'transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted/50',
				className
			)}
			{...props}
		/>
	)
}

const tableHeadVariants = cva(
	'h-10 min-w-[85px] border-b border-border px-2 text-left align-middle text-sm leading-[18px] font-medium whitespace-nowrap text-muted-foreground-subtle [&:has([role=checkbox])]:w-10 [&:has([role=checkbox])]:min-w-10 [&:has([role=checkbox])]:pr-2',
	{
		variants: {
			variant: {
				default: '',
				button: 'text-foreground'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function TableHead({
	className,
	variant,
	...props
}: React.ComponentProps<'th'> & VariantProps<typeof tableHeadVariants>) {
	return (
		<th
			data-slot='table-head'
			className={cn(tableHeadVariants({ variant }), className)}
			{...props}
		/>
	)
}

const tableCellVariants = cva(
	'min-w-[85px] border-b border-border p-2 align-middle text-sm leading-[18px] font-normal whitespace-nowrap text-foreground [&:has([role=checkbox])]:w-10 [&:has([role=checkbox])]:min-w-10 [&:has([role=checkbox])]:pr-2',
	{
		variants: {
			variant: {
				default: '',
				interactive: 'bg-transparent hover:bg-muted/50'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function TableCell({
	className,
	variant,
	...props
}: React.ComponentProps<'td'> & VariantProps<typeof tableCellVariants>) {
	return (
		<td
			data-slot='table-cell'
			className={cn(tableCellVariants({ variant }), className)}
			{...props}
		/>
	)
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
	return (
		<caption
			data-slot='table-caption'
			className={cn('pt-4 text-center text-sm text-muted-foreground', className)}
			{...props}
		/>
	)
}

function TableCellText({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='table-cell-text'
			className={cn('min-w-0 truncate text-sm leading-[18px]', className)}
			{...props}
		/>
	)
}

function TableHeadButton({ className, ...props }: React.ComponentProps<'button'>) {
	return (
		<button
			data-slot='table-head-button'
			className={cn(
				"inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-sm leading-[18px] font-medium text-foreground outline-none transition-[background-color,box-shadow] hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}
		/>
	)
}

export {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableCellText,
	TableFooter,
	TableHead,
	TableHeadButton,
	TableHeader,
	TableRow,
	tableCellVariants,
	tableHeadVariants
}
