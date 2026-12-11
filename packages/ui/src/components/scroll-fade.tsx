import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area'
import { cn } from '../lib/cn'
import {
	ScrollAreaContent,
	ScrollAreaCorner,
	ScrollAreaViewport,
	ScrollBar
} from './scroll-area'

type ScrollFadeProps = React.ComponentProps<'div'> & {
	/** `both` also fades the left and right edges while content overflows sideways. */
	axis?: 'y' | 'both'
	/** Off when a sticky first column covers the left edge; it fades its own edge via `data-scroll-left`. */
	fadeLeft?: boolean
	maxHeight?: string
	scrollbars?: 'both' | 'native'
}

type ScrollFadeState = {
	canScrollUp: boolean
	canScrollDown: boolean
	canScrollLeft: boolean
	canScrollRight: boolean
	isScrollable: boolean
}

const SCROLL_THRESHOLD_PX = 4
const FADE_PX = 24

const initialScrollState: ScrollFadeState = {
	canScrollUp: false,
	canScrollDown: false,
	canScrollLeft: false,
	canScrollRight: false,
	isScrollable: false
}

function edgeFade(direction: 'bottom' | 'right', start: boolean, end: boolean) {
	if (start && end) {
		return `linear-gradient(to ${direction}, transparent, black ${FADE_PX}px, black calc(100% - ${FADE_PX}px), transparent)`
	}
	if (end)
		return `linear-gradient(to ${direction}, black calc(100% - ${FADE_PX}px), transparent)`
	if (start) return `linear-gradient(to ${direction}, transparent, black ${FADE_PX}px)`
	return undefined
}

function ScrollFade({
	axis = 'y',
	children,
	className,
	fadeLeft = true,
	maxHeight = '10rem',
	scrollbars = 'native',
	style,
	...props
}: ScrollFadeProps) {
	const ref = useRef<HTMLDivElement>(null)
	const [scrollState, setScrollState] = useState<ScrollFadeState>(initialScrollState)

	const updateScrollState = useCallback(() => {
		const el = ref.current
		if (!el) return
		const overflowAmount = el.scrollHeight - el.clientHeight
		const overflowX = el.scrollWidth - el.clientWidth
		const nextState = {
			canScrollUp: el.scrollTop > SCROLL_THRESHOLD_PX,
			canScrollDown: overflowAmount - el.scrollTop > SCROLL_THRESHOLD_PX,
			canScrollLeft: axis === 'both' && el.scrollLeft > SCROLL_THRESHOLD_PX,
			canScrollRight: axis === 'both' && overflowX - el.scrollLeft > SCROLL_THRESHOLD_PX,
			isScrollable: overflowAmount > SCROLL_THRESHOLD_PX
		}
		setScrollState((current) =>
			current.canScrollUp === nextState.canScrollUp &&
			current.canScrollDown === nextState.canScrollDown &&
			current.canScrollLeft === nextState.canScrollLeft &&
			current.canScrollRight === nextState.canScrollRight &&
			current.isScrollable === nextState.isScrollable
				? current
				: nextState
		)
	}, [axis])

	const handleRef = useCallback((node: HTMLDivElement | null) => {
		ref.current = node
	}, [])

	useLayoutEffect(() => {
		updateScrollState()
		const el = ref.current
		if (!el) return undefined

		let frame: number | null = null
		const scheduleUpdate = () => {
			if (frame !== null) return
			frame = window.requestAnimationFrame(() => {
				frame = null
				updateScrollState()
			})
		}

		const resizeObserver =
			typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleUpdate)
		resizeObserver?.observe(el)
		for (const child of el.children) {
			resizeObserver?.observe(child)
		}

		const mutationObserver =
			typeof MutationObserver === 'undefined'
				? null
				: new MutationObserver(() => {
						resizeObserver?.disconnect()
						resizeObserver?.observe(el)
						for (const child of el.children) {
							resizeObserver?.observe(child)
						}
						scheduleUpdate()
					})
		mutationObserver?.observe(el, {
			childList: true,
			characterData: true,
			subtree: true
		})

		window.addEventListener('resize', scheduleUpdate)

		return () => {
			if (frame !== null) window.cancelAnimationFrame(frame)
			resizeObserver?.disconnect()
			mutationObserver?.disconnect()
			window.removeEventListener('resize', scheduleUpdate)
		}
	}, [maxHeight, updateScrollState])

	const { canScrollDown, canScrollLeft, canScrollRight, canScrollUp, isScrollable } =
		scrollState
	const masks = [
		edgeFade('bottom', canScrollUp, canScrollDown),
		edgeFade('right', fadeLeft && canScrollLeft, canScrollRight)
	].filter(Boolean)
	const mask = masks.length > 0 ? masks.join(', ') : undefined
	const maskStyle: React.CSSProperties = {
		maskImage: mask,
		WebkitMaskImage: mask,
		// Both edges fading: keep only what both gradients keep.
		maskComposite: masks.length > 1 ? 'intersect' : undefined
	}

	if (scrollbars === 'both') {
		return (
			<ScrollAreaPrimitive.Root
				data-slot='scroll-fade'
				data-scrollable={isScrollable || undefined}
				data-scroll-left={canScrollLeft || undefined}
				className={cn('group/scroll-area relative overflow-hidden', className)}
				style={{ height: maxHeight, ...style }}
				{...props}>
				<ScrollAreaViewport
					ref={handleRef}
					onScroll={updateScrollState}
					className='overscroll-contain'
					style={maskStyle}>
					<ScrollAreaContent>{children}</ScrollAreaContent>
				</ScrollAreaViewport>
				<ScrollBar orientation='horizontal' visibility='auto' />
				<ScrollBar orientation='vertical' visibility='auto' />
				<ScrollAreaCorner />
			</ScrollAreaPrimitive.Root>
		)
	}

	return (
		<div
			ref={handleRef}
			onScroll={updateScrollState}
			data-slot='scroll-fade'
			data-scrollable={isScrollable || undefined}
			data-scroll-left={canScrollLeft || undefined}
			className={cn(isScrollable ? 'overflow-y-auto' : 'overflow-visible', className)}
			style={{
				maxHeight,
				...maskStyle,
				...style
			}}
			{...props}>
			{children}
		</div>
	)
}

export { ScrollFade }
