/**
 * Animation constants for Motion (motion/react).
 *
 * Single source of truth is the transitions.dev token scale (also defined as
 * CSS custom properties in `styles/globals.css` — the two layers agree). Names
 * and values below mirror `--duration-*` / `--ease-*`; usage follows Emil
 * Kowalski's blueprint (ease-out for enter/exit, ease-in-out for on-screen
 * movement, linear only for constant-speed). Tuned for a productivity tool:
 * fast, purposeful, non-distracting.
 *
 * Durations are in SECONDS here (Motion's unit); the CSS tokens are in ms.
 */

export const easings = {
	/** ease-out — snappy, responsive. Default for enter/exit. (`--ease-smooth-out`) */
	smoothOut: [0.22, 1, 0.36, 1] as const,
	/** Subtle overshoot for digit/text reveal. */
	bounce: [0.34, 1.36, 0.64, 1] as const,
	/** Stronger ease-in-out for decisive on-screen movement — the sliding tab indicator. (`--ease-in-out-strong`) */
	inOutStrong: [0.65, 0, 0.35, 1] as const
} as const

export const durations = {
	/** 40ms — per-item stagger offset. (`--duration-stagger`) */
	stagger: 0.04,
	/** 80ms — micro delays, path/tooltip delay. (`--duration-micro`) */
	micro: 0.08,
	/** 150ms — hovers, button feedback, tooltips, small elements. (`--duration-quick`) */
	quick: 0.15,
	/** 250ms — modals, drawers, panels, page/view transitions. (`--duration-fast`) */
	fast: 0.25,
	/** 350ms — panel/toast close. (`--duration-medium`) */
	medium: 0.35,
	/** 400ms — panel open, skeleton reveal; also marketing-preview enter. (`--duration-slow`) */
	slow: 0.4,
	/** 500ms — emphasis moments, badge appear, text reveal, success check. (`--duration-very-slow`) */
	verySlow: 0.5,
	/**
	 * Bespoke SERP-compare connector timings (no transitions.dev equivalent —
	 * these are illustration-specific, where longer durations are allowed).
	 */
	previewStroke: 0.6,
	previewStrokeOpacity: 0.3
} as const

export const distances = {
	/** 8px — small text/digit reveal travel. */
	base: 8
} as const

export const blurs = {
	/** 2px — small text/digit reveal blur. */
	small: 2
} as const

export const springs = {
	/** Snappy spring - tabs, segmented controls, indicators */
	snappy: {
		type: 'spring' as const,
		stiffness: 400,
		damping: 30
	},
	/** Default spring - toggles, most UI, address bar */
	default: {
		type: 'spring' as const,
		stiffness: 300,
		damping: 30
	},
	/** Soft spring - larger elements, panels, section collapse */
	soft: {
		type: 'spring' as const,
		stiffness: 200,
		damping: 25
	},
	/** Duration-based spring - when you need a predictable timing */
	timed: {
		type: 'spring' as const,
		duration: durations.fast,
		bounce: 0
	},
	/** Bouncy spring - occasional elements that deserve a subtle pop (VPN bar, notifications) */
	bouncy: {
		type: 'spring' as const,
		duration: durations.slow,
		bounce: 0.15
	},
	/** Subtle bounce - micro state changes without drawing too much attention */
	subtleBounce: {
		type: 'spring' as const,
		stiffness: 320,
		damping: 28,
		mass: 0.8
	}
} as const

export const transitions = {
	/** Default UI transition */
	default: {
		duration: durations.fast,
		ease: easings.smoothOut
	},
	/** Fast transition for micro-interactions */
	fast: {
		duration: durations.fast,
		ease: easings.smoothOut
	},
	/** Layout/height change transition */
	layout: {
		duration: durations.fast,
		ease: easings.smoothOut
	},
	/** Content crossfade */
	fade: {
		duration: durations.quick,
		ease: easings.smoothOut
	},
	/** Panel collapse/expand */
	panel: {
		type: 'spring' as const,
		duration: 0.3,
		bounce: 0
	},
	/** Individual list item enter/exit */
	item: {
		type: 'spring' as const,
		duration: durations.fast,
		bounce: 0
	},
	/** Sliding selection indicator — matches TabsIndicator timing */
	indicator: {
		duration: durations.fast,
		ease: easings.inOutStrong
	}
} as const

/**
 * Motion component presets for common animation patterns.
 * Use with spread: <motion.div {...motionPresets.fadeInUp} />
 */
export const motionPresets = {
	/** Fade in while sliding up - default entrance */
	fadeInUp: {
		initial: { opacity: 0, y: 12 },
		animate: { opacity: 1, y: 0 },
		transition: { duration: durations.fast, ease: easings.smoothOut }
	},
	/** Fade in with subtle slide - sidebar items, smaller elements */
	fadeInUpSmall: {
		initial: { opacity: 0, y: 8 },
		animate: { opacity: 1, y: 0 },
		transition: transitions.panel
	},
	/** Simple fade in - no movement */
	fadeIn: {
		initial: { opacity: 0 },
		animate: { opacity: 1 },
		transition: { duration: durations.quick, ease: easings.smoothOut }
	},
	/** Fade in with scale - icon buttons, small interactive elements */
	fadeInScale: {
		initial: { opacity: 0, scale: 0.9 },
		animate: { opacity: 1, scale: 1 },
		exit: { opacity: 0, scale: 0.95 },
		transition: transitions.item
	},
	/**
	 * Collapsible section - height + opacity toggle.
	 * Note: animating height triggers layout recalculation each frame which is
	 * expensive in general. Acceptable here because collapse targets are small,
	 * isolated sidebar sections with few children -- not large scrolling lists.
	 * If perf becomes an issue, migrate to grid-template-rows (0fr → 1fr).
	 */
	collapse: {
		hidden: { opacity: 0, height: 0, scale: 0.98, overflow: 'hidden' as const },
		visible: {
			opacity: 1,
			height: 'auto' as const,
			scale: 1,
			transitionEnd: { overflow: 'visible' as const }
		},
		transition: transitions.panel,
		style: { transformOrigin: 'top' as const }
	},
	bottomPanel: {
		hidden: { opacity: 0, height: 0, overflow: 'hidden' as const },
		visible: { opacity: 1, height: 'auto' as const, overflow: 'hidden' as const },
		transition: transitions.panel,
		style: { overflow: 'hidden' as const, transformOrigin: 'bottom' as const }
	}
} as const

/**
 * Imperative animation sequences for use with motion's `animate()`.
 * @example animate(el, tapAnimations.pop.keyframes, tapAnimations.pop.options)
 */
export const tapAnimations = {
	/** Scale down then spring back - favourite stars, like buttons, toggle icons */
	pop: {
		keyframes: { scale: [1, 0.75, 1.15, 1] },
		options: { duration: durations.medium }
	}
}

export const gscDialogTransitions = {
	spinnerRotation: {
		duration: 1.5,
		repeat: Infinity,
		ease: 'linear' as const
	},
	arcComplete: {
		duration: 0.6,
		ease: easings.smoothOut
	}
} as const

/**
 * Helper to add delay to a motion preset.
 * @example <motion.div {...withDelay(motionPresets.fadeInUp, 0.1)} />
 */
export function withDelay<T extends { transition: object }>(preset: T, delay: number): T {
	return {
		...preset,
		transition: { ...preset.transition, delay }
	}
}
