import { useSyncExternalStore } from 'react'

const REDUCED_EFFECTS_CLASS = 'reduced-effects'

function subscribe(onChange: () => void): () => void {
	const observer = new MutationObserver(onChange)
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['class']
	})
	return () => observer.disconnect()
}

function getSnapshot(): boolean {
	return document.documentElement.classList.contains(REDUCED_EFFECTS_CLASS)
}

/**
 * True when the host app has flagged software rendering by putting
 * `reduced-effects` on <html> (the desktop app does this when Chromium runs
 * without GPU acceleration). The root class is the cross-package contract, so
 * primitives can degrade expensive effects (blur transitions, ambient loops)
 * without depending on any app store. Always false in apps that never set it.
 */
export function useRootReducedEffects(): boolean {
	return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
