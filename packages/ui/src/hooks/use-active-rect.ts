import * as React from 'react'

const DEFAULT_ATTRIBUTE_FILTER = ['data-state', 'data-pressed', 'data-selected']

export function useActiveRect(
	activeValue: string | undefined,
	activeSelector: string,
	attributeFilter: string[] = DEFAULT_ATTRIBUTE_FILTER
) {
	const containerRef = React.useRef<HTMLDivElement>(null)
	const [rect, setRect] = React.useState<{ left: number; width: number } | null>(null)

	React.useEffect(() => {
		const el = containerRef.current
		if (!el) return

		const measure = () => {
			const active = el.querySelector(activeSelector) as HTMLElement | null
			if (active) {
				setRect({ left: active.offsetLeft, width: active.offsetWidth })
			}
		}

		measure()

		const mutationObserver = new MutationObserver(measure)
		mutationObserver.observe(el, {
			attributes: true,
			attributeFilter,
			subtree: true
		})

		const resizeObserver = new ResizeObserver(measure)
		resizeObserver.observe(el)

		return () => {
			mutationObserver.disconnect()
			resizeObserver.disconnect()
		}
	}, [activeValue, activeSelector])

	return { containerRef, rect }
}
