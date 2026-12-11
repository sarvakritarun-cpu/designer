import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '../lib/cn'
import { Separator } from './separator'

function ItemGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			role='list'
			data-slot='item-group'
			className={cn('group/item-group flex flex-col gap-4', className)}
			{...props}
		/>
	)
}

function ItemSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot='item-separator'
			orientation='horizontal'
			className={cn('my-0', className)}
			{...props}
		/>
	)
}

const itemVariants = cva(
	'group/item flex items-start overflow-hidden rounded-lg border border-transparent text-sm transition-colors duration-(--duration-quick) outline-none [a]:transition-colors [a]:hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
	{
		variants: {
			variant: {
				default: 'bg-transparent',
				outline: 'border-border',
				muted: 'bg-muted/50'
			},
			size: {
				default: 'flex-wrap gap-2.5 px-3 py-2.5',
				sm: 'flex-wrap gap-2.5 px-3 py-2.5',
				xs: 'flex-wrap gap-2 px-2.5 py-2'
			}
		},
		defaultVariants: {
			variant: 'default',
			size: 'default'
		}
	}
)

export type ItemProps = useRender.ComponentProps<'div'> &
	VariantProps<typeof itemVariants>

function Item({
	className,
	variant = 'default',
	size = 'default',
	render,
	...props
}: ItemProps) {
	return useRender({
		defaultTagName: 'div',
		props: mergeProps<'div'>(
			{
				className: cn(itemVariants({ variant, size, className }))
			},
			props
		),
		render,
		state: {
			slot: 'item',
			variant,
			size
		}
	})
}

const itemMediaVariants = cva(
	'flex shrink-0 items-center justify-center text-foreground group-has-data-[slot=item-description]/item:self-start [&_svg]:pointer-events-none [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default:
					'bg-transparent group-data-[size=xs]/item:[&_svg:not([class*=size-])]:size-4 [&_svg:not([class*=size-])]:size-4',
				'icon-simple':
					'bg-transparent group-data-[size=xs]/item:[&_svg:not([class*=size-])]:size-4 [&_svg:not([class*=size-])]:size-4',
				icon: 'size-8 rounded-sm border border-border bg-muted [&_svg:not([class*=size-])]:size-4',
				image:
					'size-10 overflow-hidden rounded-sm [&_img]:size-full [&_img]:object-cover',
				avatar:
					'size-8 overflow-hidden rounded-full [&_[data-slot=avatar]]:size-8 [&_img]:size-full [&_img]:object-cover',
				'avatar-group':
					'w-20 justify-start bg-transparent *:data-[slot=avatar]:border-2 *:data-[slot=avatar]:border-background'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function ItemMedia({
	className,
	variant = 'default',
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof itemMediaVariants>) {
	return (
		<div
			data-slot='item-media'
			data-variant={variant}
			className={cn(itemMediaVariants({ variant, className }))}
			{...props}
		/>
	)
}

function ItemContent({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='item-content'
			className={cn(
				'flex min-w-px flex-1 flex-col items-start justify-center gap-1 [&+[data-slot=item-content]]:flex-none',
				className
			)}
			{...props}
		/>
	)
}

function ItemTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='item-title'
			className={cn(
				'flex w-full items-center gap-2 text-sm leading-4 font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function ItemDescription({ className, ...props }: React.ComponentProps<'p'>) {
	return (
		<p
			data-slot='item-description'
			className={cn(
				'line-clamp-2 w-full text-sm leading-[18px] font-normal text-balance text-muted-foreground group-data-[size=xs]/item:text-xs group-data-[size=xs]/item:leading-4',
				'[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4',
				className
			)}
			{...props}
		/>
	)
}

function ItemActions({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='item-actions'
			className={cn(
				'flex shrink-0 items-center justify-end gap-2 self-stretch',
				className
			)}
			{...props}
		/>
	)
}

function ItemHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='item-header'
			className={cn('flex basis-full items-center justify-between gap-2', className)}
			{...props}
		/>
	)
}

function ItemFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='item-footer'
			className={cn('flex basis-full items-center justify-between gap-2', className)}
			{...props}
		/>
	)
}

export {
	Item,
	ItemMedia,
	ItemContent,
	ItemActions,
	ItemGroup,
	ItemSeparator,
	ItemTitle,
	ItemDescription,
	ItemHeader,
	ItemFooter
}
