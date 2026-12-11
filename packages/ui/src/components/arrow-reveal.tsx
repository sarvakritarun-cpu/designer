import { cn } from '../lib/cn'

/**
 * ArrowReveal — a chevron that reveals its shaft and slides forward on hover,
 * reading as a chevron *becoming* an arrow. Ported from the marketing site's
 * `arrow-reveal` primitive, rebuilt token-native and pure-CSS.
 *
 * Driven entirely by `group-hover` / `group-focus-visible` on an ancestor — the
 * parent link/button just needs the `group` class; no `hovered` prop, no JS
 * state, keyboard-focus for free. Attribute animation (the marketing version
 * tweened SVG `x2` / path `d`) is reframed as CSS transforms so it transitions
 * without JS: the shaft scales in from the tail, the chevron translates forward.
 *
 * Reduced motion is honoured by the shell MotionConfig for JS motion; these are
 * CSS transitions, so they also respect the `motion-reduce:` guard applied here
 * (transforms snap, opacity still swaps).
 *
 * @example
 * <a className='group inline-flex items-center gap-1.5'>
 *   Read the release
 *   <ArrowReveal />
 * </a>
 */
export function ArrowReveal({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden
			viewBox='0 0 16 16'
			fill='none'
			className={cn('size-4 shrink-0 overflow-visible', className)}>
			{/* Shaft — hidden at rest, grows in from the tail (scaleX) on hover. */}
			<line
				x1='3'
				y1='8'
				x2='11'
				y2='8'
				strokeWidth='1.5'
				strokeLinecap='round'
				className={cn(
					'origin-left text-muted-foreground-icon opacity-0 [stroke:currentColor]',
					'[transform:scaleX(0.4)] transition-[opacity,transform,color] duration-(--duration-fast) ease-smooth-out',
					'group-hover:text-foreground group-hover:opacity-100 group-hover:[transform:scaleX(1)]',
					'group-focus-visible:text-foreground group-focus-visible:opacity-100 group-focus-visible:[transform:scaleX(1)]',
					'motion-reduce:transition-none'
				)}
			/>
			{/* Chevron — dim at rest, brightens and slides forward on hover. */}
			<path
				d='M7.5 4.5L11 8L7.5 11.5'
				strokeWidth='1.5'
				strokeLinecap='round'
				strokeLinejoin='round'
				className={cn(
					'text-muted-foreground-icon opacity-40 [stroke:currentColor]',
					'transition-[opacity,transform,color] duration-(--duration-fast) ease-smooth-out',
					'group-hover:text-foreground group-hover:opacity-90 group-hover:[transform:translateX(2px)]',
					'group-focus-visible:text-foreground group-focus-visible:opacity-90 group-focus-visible:[transform:translateX(2px)]',
					'motion-reduce:transition-none'
				)}
			/>
		</svg>
	)
}
