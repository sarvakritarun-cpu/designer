import { type RefObject } from 'react'
import { useInView, usePageInView, useReducedMotion } from 'motion/react'
import { useRootReducedEffects } from './use-root-reduced-effects'
import { useWindowFocused } from './use-window-focused'

/**
 * Returns `true` when it's appropriate to run a background animation loop.
 *
 * Animation loops (carousels, phase sequencers, sparklines, marquees) waste
 * CPU and cause catch-up bursts when they keep ticking while the user can't
 * see them. This hook folds together the four conditions worth checking:
 *
 *   1. `prefers-reduced-motion` is not set
 *   2. The page/tab is visible (document.visibilitychange)
 *   3. The window has OS focus (blur/focus — required for Electron cmd-tab)
 *   4. The referenced element is within the viewport
 *   5. The app hasn't flagged software rendering (`reduced-effects` on <html>)
 *
 * Gate your timer setup on this single boolean. When any condition flips,
 * React tears down your effect and all pending timers are cleared — the
 * next cycle starts fresh on return instead of flushing a queued burst.
 */
export function useAnimationGating(ref: RefObject<Element | null>): boolean {
	const reducedMotion = useReducedMotion()
	const reducedEffects = useRootReducedEffects()
	const pageInView = usePageInView()
	const windowFocused = useWindowFocused()
	const elementInView = useInView(ref, { amount: 0.1 })

	return pageInView && windowFocused && elementInView && !reducedMotion && !reducedEffects
}
