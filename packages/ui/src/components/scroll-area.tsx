import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import { cn } from '../lib/cn'

const scrollAreaVariants = cva('relative overflow-hidden', {
	variants: {
		variant: {
			default: 'rounded-md border border-border bg-background text-foreground',
			unstyled: 'rounded-none border-0 bg-transparent'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
})

const scrollBarClassName =
	'flex touch-none p-px transition-colors select-none data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-l data-vertical:border-l-transparent'

type ScrollAreaScrollbarMode = 'vertical' | 'horizontal' | 'both' | 'none'
type ScrollBarVisibility = 'always' | 'auto'
/** The edges of a vertical scroll area that fade while content is scrolled past them. */
type ScrollFadeEdges = 'top' | 'bottom' | 'both'

// Each fade grows with the content past its edge, up to 2.5rem, and is gone at that end. Written
// out in full so Tailwind finds the classes.
const scrollFadeClassNames: Record<ScrollFadeEdges, string> = {
	top: '[mask-image:linear-gradient(to_bottom,transparent,black_min(var(--scroll-area-overflow-y-start,0px),2.5rem))]',
	bottom:
		'[mask-image:linear-gradient(to_bottom,black_calc(100%_-_min(var(--scroll-area-overflow-y-end,0px),2.5rem)),transparent)]',
	both: '[mask-image:linear-gradient(to_bottom,transparent,black_min(var(--scroll-area-overflow-y-start,0px),2.5rem),black_calc(100%_-_min(var(--scroll-area-overflow-y-end,0px),2.5rem)),transparent)]'
}

type ScrollAreaProps = ScrollAreaPrimitive.Root.Props &
	VariantProps<typeof scrollAreaVariants> & {
		contentClassName?: string
		/** Fades the viewport at these edges while content is scrolled past them. */
		fade?: ScrollFadeEdges
		scrollbars?: ScrollAreaScrollbarMode
		viewportClassName?: string
		viewportRef?: React.Ref<HTMLDivElement>
	}

type ScrollBarProps = ScrollAreaPrimitive.Scrollbar.Props & {
	visibility?: ScrollBarVisibility
}

function ScrollArea({
	children,
	className,
	contentClassName,
	fade,
	scrollbars = 'vertical',
	variant = 'default',
	viewportClassName,
	viewportRef,
	...props
}: ScrollAreaProps) {
	const showVertical = scrollbars === 'vertical' || scrollbars === 'both'
	const showHorizontal = scrollbars === 'horizontal' || scrollbars === 'both'

	return (
		<ScrollAreaPrimitive.Root
			data-slot='scroll-area'
			className={cn(scrollAreaVariants({ variant }), className)}
			{...props}>
			<ScrollAreaViewport
				ref={viewportRef}
				className={cn(fade && scrollFadeClassNames[fade], viewportClassName)}>
				<ScrollAreaContent className={contentClassName}>{children}</ScrollAreaContent>
			</ScrollAreaViewport>
			{showVertical ? <ScrollBar orientation='vertical' /> : null}
			{showHorizontal ? <ScrollBar orientation='horizontal' /> : null}
			{scrollbars !== 'none' ? <ScrollAreaCorner /> : null}
		</ScrollAreaPrimitive.Root>
	)
}

function ScrollAreaViewport({
	className,
	ref,
	...props
}: ScrollAreaPrimitive.Viewport.Props & {
	ref?: React.Ref<HTMLDivElement>
}) {
	return (
		<ScrollAreaPrimitive.Viewport
			ref={ref}
			data-slot='scroll-area-viewport'
			className={cn(
				'size-full rounded-[inherit] outline-none transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1',
				className
			)}
			{...props}
		/>
	)
}

function ScrollAreaContent({ className, ...props }: ScrollAreaPrimitive.Content.Props) {
	return (
		<ScrollAreaPrimitive.Content
			data-slot='scroll-area-content'
			style={{
				minWidth: '100%'
			}}
			className={cn('min-w-full', className)}
			{...props}
		/>
	)
}

function ScrollBar({
	className,
	orientation = 'vertical',
	visibility = 'always',
	...props
}: ScrollBarProps) {
	return (
		<ScrollAreaPrimitive.Scrollbar
			data-slot='scroll-area-scrollbar'
			data-orientation={orientation}
			orientation={orientation}
			className={cn(
				scrollBarClassName,
				visibility === 'auto' &&
					'pointer-events-none opacity-0 transition-opacity group-hover/scroll-area:pointer-events-auto group-hover/scroll-area:opacity-100 group-focus-within/scroll-area:pointer-events-auto group-focus-within/scroll-area:opacity-100',
				className
			)}
			{...props}>
			<ScrollAreaPrimitive.Thumb
				data-slot='scroll-area-thumb'
				className='relative flex-1 rounded-full bg-border'
			/>
		</ScrollAreaPrimitive.Scrollbar>
	)
}

function ScrollAreaCorner({ className, ...props }: ScrollAreaPrimitive.Corner.Props) {
	return (
		<ScrollAreaPrimitive.Corner
			data-slot='scroll-area-corner'
			className={cn('bg-transparent', className)}
			{...props}
		/>
	)
}

export {
	ScrollArea,
	ScrollAreaContent,
	ScrollAreaCorner,
	scrollAreaVariants,
	ScrollAreaViewport,
	ScrollBar,
	scrollBarClassName
}
export type { ScrollAreaProps, ScrollAreaScrollbarMode, ScrollBarProps, ScrollFadeEdges }
