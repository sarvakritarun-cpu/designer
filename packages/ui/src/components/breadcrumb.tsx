import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { ChevronRight, MoreHorizontal } from 'lucide-react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '../lib/cn'

// shadcn's base-nova breadcrumb. Divergences (DESIGN.md, Registry alignment): BreadcrumbList's
// `size`, and BreadcrumbLink's focus ring, since in-app trails render it as a button.

function Breadcrumb({ className, ...props }: React.ComponentProps<'nav'>) {
	return (
		<nav
			aria-label='breadcrumb'
			data-slot='breadcrumb'
			className={cn(className)}
			{...props}
		/>
	)
}

const breadcrumbListVariants = cva('flex items-center gap-1.5 text-muted-foreground', {
	variants: {
		size: {
			default: 'flex-wrap text-sm wrap-break-word',
			// One line in a pane's header: earlier steps keep their width, the current page truncates.
			xs: 'min-w-0 flex-nowrap text-xs leading-4 [&>[data-slot=breadcrumb-item]]:shrink-0 [&>[data-slot=breadcrumb-item]:last-child]:min-w-0 [&>[data-slot=breadcrumb-item]:last-child]:shrink [&_[data-slot=breadcrumb-link]]:whitespace-nowrap [&_[data-slot=breadcrumb-page]]:truncate'
		}
	},
	defaultVariants: { size: 'default' }
})

function BreadcrumbList({
	className,
	size = 'default',
	...props
}: React.ComponentProps<'ol'> & VariantProps<typeof breadcrumbListVariants>) {
	return (
		<ol
			data-slot='breadcrumb-list'
			data-size={size}
			className={cn(breadcrumbListVariants({ size }), className)}
			{...props}
		/>
	)
}

function BreadcrumbItem({ className, ...props }: React.ComponentProps<'li'>) {
	return (
		<li
			data-slot='breadcrumb-item'
			className={cn('inline-flex items-center gap-1', className)}
			{...props}
		/>
	)
}

function BreadcrumbLink({ className, render, ...props }: useRender.ComponentProps<'a'>) {
	return useRender({
		defaultTagName: 'a',
		props: mergeProps<'a'>(
			{
				className: cn(
					'cursor-pointer rounded-sm transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
					className
				)
			},
			props
		),
		render,
		state: {
			slot: 'breadcrumb-link'
		}
	})
}

function BreadcrumbPage({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='breadcrumb-page'
			role='link'
			aria-disabled='true'
			aria-current='page'
			className={cn('font-normal text-foreground', className)}
			{...props}
		/>
	)
}

function BreadcrumbSeparator({
	children,
	className,
	...props
}: React.ComponentProps<'li'>) {
	return (
		<li
			data-slot='breadcrumb-separator'
			role='presentation'
			aria-hidden='true'
			className={cn('[&>svg]:size-3.5', className)}
			{...props}>
			{children ?? <ChevronRight className='rtl:rotate-180' />}
		</li>
	)
}

function BreadcrumbEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='breadcrumb-ellipsis'
			role='presentation'
			aria-hidden='true'
			className={cn('flex size-5 items-center justify-center [&>svg]:size-4', className)}
			{...props}>
			<MoreHorizontal />
			<span className='sr-only'>More</span>
		</span>
	)
}

export {
	Breadcrumb,
	BreadcrumbList,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbPage,
	BreadcrumbSeparator,
	BreadcrumbEllipsis
}
