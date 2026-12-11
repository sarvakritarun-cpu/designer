import { type ClassValue, clsx } from 'cn'
import { extendTailwindMerge } from 'cn/config'

/**
 * `shadow-ring-*` are our own tokens, and tailwind-merge cannot classify a name it
 * has not been told about — so it kept both `shadow-ring-input` and `shadow-none`,
 * leaving CSS order to decide and call sites reaching for `!important` to win.
 * Registering them puts every shadow in one conflict group, so the last one wins
 * like any other utility.
 */
const twMerge = extendTailwindMerge({
	extend: {
		classGroups: {
			shadow: [
				{
					shadow: [
						'ring-2xs',
						'ring-xs',
						'ring-sm',
						'ring-md',
						'ring-input',
						'ring-hard-md'
					]
				}
			]
		}
	}
})

/**
 * Merge class names with Tailwind-aware conflict resolution.
 * Pure (clsx + tailwind-merge only) — the app-coupled helpers stay in the app's
 * `src/lib/utils.ts`, which re-exports this `cn` for app code.
 */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs))
}
