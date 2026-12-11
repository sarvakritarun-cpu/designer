import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRootReducedEffects } from '../hooks/use-root-reduced-effects'
import { durations } from '../lib/animation'
import { cn } from '../lib/cn'

interface AnimatedTextProps {
	textKey: string
	children: ReactNode
	className?: string
}

/**
 * Keyed text swap — AnimatedIcon's sibling for words. The wrapper is
 * `relative` because popLayout absolutely positions the exiting span against
 * the nearest positioned ancestor; without it the old text escapes whatever
 * container is clipping or animating width.
 */
export function AnimatedText({ textKey, children, className }: AnimatedTextProps) {
	// Blur transitions re-rasterise per frame — skip them for reduced-motion
	// users and on software rendering alike.
	const prefersReducedMotion = useReducedMotion()
	const reducedEffects = useRootReducedEffects()
	const reduceMotion = prefersReducedMotion || reducedEffects

	return (
		<span className='relative inline-flex min-w-0 max-w-full'>
			<AnimatePresence mode='popLayout' initial={false}>
				<motion.span
					key={textKey}
					initial={
						reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, filter: 'blur(2px)' }
					}
					animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
					exit={
						reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, filter: 'blur(2px)' }
					}
					transition={{ duration: reduceMotion ? 0 : durations.quick }}
					className={cn('inline-block max-w-full truncate', className)}>
					{children}
				</motion.span>
			</AnimatePresence>
		</span>
	)
}
