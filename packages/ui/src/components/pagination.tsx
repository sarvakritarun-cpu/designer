import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from 'lucide-react'
import { cn } from '../lib/cn'
import { Button, type ButtonProps } from './button'

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
	return (
		<nav
			role='navigation'
			aria-label='pagination'
			data-slot='pagination'
			className={cn('mx-auto flex w-full justify-center', className)}
			{...props}
		/>
	)
}

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
	return (
		<ul
			data-slot='pagination-content'
			className={cn('flex flex-row items-center gap-0.5', className)}
			{...props}
		/>
	)
}

function PaginationItem({ ...props }: React.ComponentProps<'li'>) {
	return <li data-slot='pagination-item' {...props} />
}

const paginationLinkVariants = cva(
	"h-8 rounded-md border text-sm leading-[18px] font-medium shadow-none transition-[color,background-color,border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 active:not-aria-[haspopup]:scale-100 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			shape: {
				page: 'size-8 p-0',
				previous: 'gap-0.5 py-2 pr-2.5 pl-1.5',
				next: 'gap-0.5 py-2 pr-1.5 pl-2.5'
			},
			active: {
				true: 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
				false:
					'border-transparent bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground'
			}
		},
		defaultVariants: {
			shape: 'page',
			active: false
		}
	}
)

type PaginationLinkProps = Omit<ButtonProps, 'variant' | 'size' | 'shape'> &
	Pick<VariantProps<typeof paginationLinkVariants>, 'shape'> & {
		isActive?: boolean
	}

function PaginationLink({
	className,
	isActive,
	shape = 'page',
	type = 'button',
	...props
}: PaginationLinkProps) {
	return (
		<Button
			type={type}
			aria-current={isActive ? 'page' : undefined}
			data-slot='pagination-link'
			data-active={isActive}
			variant='ghost'
			size={shape === 'page' ? 'icon' : 'default'}
			className={cn(
				paginationLinkVariants({ shape, active: isActive }),
				'tabular-nums',
				className
			)}
			{...props}
		/>
	)
}

function PaginationPrevious({
	className,
	text = 'Previous',
	...props
}: Omit<PaginationLinkProps, 'shape' | 'isActive'> & {
	text?: string
}) {
	return (
		<PaginationLink
			aria-label='Go to previous page'
			shape='previous'
			className={className}
			{...props}>
			<ChevronLeftIcon />
			<span className='hidden sm:block'>{text}</span>
		</PaginationLink>
	)
}

function PaginationNext({
	className,
	text = 'Next',
	...props
}: Omit<PaginationLinkProps, 'shape' | 'isActive'> & {
	text?: string
}) {
	return (
		<PaginationLink
			aria-label='Go to next page'
			shape='next'
			className={className}
			{...props}>
			<span className='hidden sm:block'>{text}</span>
			<ChevronRightIcon />
		</PaginationLink>
	)
}

function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			aria-hidden
			data-slot='pagination-ellipsis'
			className={cn(
				'flex size-8 items-center justify-center p-2.5 text-foreground [&_svg:not([class*=size-])]:size-4',
				className
			)}
			{...props}>
			<MoreHorizontalIcon />
			<span className='sr-only'>More pages</span>
		</span>
	)
}

export {
	Pagination,
	PaginationContent,
	PaginationLink,
	PaginationItem,
	PaginationPrevious,
	PaginationNext,
	PaginationEllipsis,
	paginationLinkVariants
}
