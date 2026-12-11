/**
 * ButtonGroup (Figma UI Refresh).
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '../lib/cn'
import { Separator } from './separator'

const buttonGroupVariants = cva(
	"flex w-fit items-stretch overflow-hidden *:focus-visible:relative *:focus-visible:z-10 has-[>input]:shadow-xs has-[>input]:[&>[data-slot=button]]:shadow-none [&>[data-slot=button]:active:not([aria-haspopup])]:scale-100 [&>[data-slot=select-trigger]:not([class*='w-'])]:w-fit [&>input]:min-w-0 [&>input]:flex-1 [&>input]:shadow-none",
	{
		variants: {
			orientation: {
				horizontal:
					'[&>*:not(:first-child)]:rounded-l-none [&>*:not(:first-child)]:border-l-0 [&>*:not(:last-child)]:rounded-r-none',
				vertical:
					'flex-col [&>*:not(:first-child)]:rounded-t-none [&>*:not(:first-child)]:border-t-0 [&>*:not(:last-child)]:rounded-b-none'
			},
			size: {
				default: "[&_svg:not([class*='size-'])]:size-3.5",
				sm: "[&_svg:not([class*='size-'])]:size-3.5"
			}
		},
		defaultVariants: {
			orientation: 'horizontal',
			size: 'default'
		}
	}
)

function ButtonGroup({
	className,
	orientation,
	size,
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof buttonGroupVariants>) {
	return (
		<div
			role='group'
			data-slot='button-group'
			data-orientation={orientation}
			className={cn(buttonGroupVariants({ orientation, size }), className)}
			{...props}
		/>
	)
}

function ButtonGroupText({
	className,
	render,
	...props
}: useRender.ComponentProps<'div'>) {
	return useRender({
		defaultTagName: 'div',
		props: mergeProps<'div'>(
			{
				className: cn(
					"flex items-center gap-2 rounded-lg border bg-muted px-2.5 text-sm font-medium shadow-xs [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
					className
				)
			},
			props
		),
		render,
		state: {
			slot: 'button-group-text'
		}
	})
}

function ButtonGroupSeparator({
	className,
	orientation = 'vertical',
	...props
}: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot='button-group-separator'
			orientation={orientation}
			className={cn(
				'relative self-stretch bg-input data-horizontal:mx-px data-horizontal:w-auto data-vertical:my-px data-vertical:h-auto',
				className
			)}
			{...props}
		/>
	)
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants }
