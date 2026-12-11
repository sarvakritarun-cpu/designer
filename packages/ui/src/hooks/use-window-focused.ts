import { useEffect, useState } from 'react'

/**
 * Tracks whether the app window currently has OS focus.
 *
 * Electron's `document.visibilitychange` only fires on minimize/hide — it
 * misses cmd-tab to another app. This hook listens to window blur/focus so
 * consumers can pause background work (animation loops, polling, etc.) the
 * moment the user switches away.
 *
 * Pair with `usePageInView` from motion/react to cover both cases: tab
 * hidden (page visibility) and window unfocused (OS-level focus).
 */
export function useWindowFocused(): boolean {
	const [focused, setFocused] = useState(() =>
		typeof document !== 'undefined' ? document.hasFocus() : true
	)

	useEffect(() => {
		const onFocus = () => setFocused(true)
		const onBlur = () => setFocused(false)
		window.addEventListener('focus', onFocus)
		window.addEventListener('blur', onBlur)
		return () => {
			window.removeEventListener('focus', onFocus)
			window.removeEventListener('blur', onBlur)
		}
	}, [])

	return focused
}
