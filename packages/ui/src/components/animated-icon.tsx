import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRootReducedEffects } from '../hooks/use-root-reduced-effects'
import { durations } from '../lib/animation'
import { cn } from '../lib/cn'

interface AnimatedIconProps {
	iconKey: string
	children: ReactNode
	className?: string
}

export function AnimatedIcon({ iconKey, children, className }: AnimatedIconProps) {
	// motion/react does not auto-honor prefers-reduced-motion for `animate` here
	// (no MotionConfig wrapper at the call sites), so gate it explicitly: a
	// reduced-motion user gets a clean instant swap with no scale/blur. Same
	// fallback on software rendering, where the blur re-rasterises per frame.
	const prefersReducedMotion = useReducedMotion()
	const reducedEffects = useRootReducedEffects()
	const reduceMotion = prefersReducedMotion || reducedEffects

	return (
		<AnimatePresence mode='popLayout' initial={false}>
			<motion.span
				key={iconKey}
				initial={
					reduceMotion ? { opacity: 0 } : { scale: 0.5, opacity: 0, filter: 'blur(4px)' }
				}
				animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
				exit={
					reduceMotion ? { opacity: 0 } : { scale: 0.5, opacity: 0, filter: 'blur(4px)' }
				}
				transition={{ duration: reduceMotion ? 0 : durations.fast }}
				className={cn('inline-flex items-center justify-center', className)}>
				{children}
			</motion.span>
		</AnimatePresence>
	)
}
