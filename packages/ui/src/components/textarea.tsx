/**
 * Redesigned Textarea (Figma UI Refresh).
 *
 * Separate from `src/components/ui/textarea.tsx` because the refresh changes
 * focus treatment (ring-[3px] vs ring-1), horizontal padding (px-2.5 vs px-3),
 * and text sizing (text-sm leading-[18px] vs text-base md:text-sm), which would
 * be visible in existing consumers.
 *
 * Project-specific tokens (rounded-lg, bg-field-control, select-text) are preserved for
 * incremental adoption alongside the refreshed form controls.
 */
import * as React from 'react'
import { cn } from '../lib/cn'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
	return (
		<textarea
			data-slot='textarea'
			className={cn(
				'bg-field-control text-foreground placeholder:text-muted-foreground flex min-h-16 w-full resize-y rounded-lg px-2.5 py-2 text-sm leading-[18px] shadow-ring-input transition-[color,box-shadow] outline-none select-text',
				'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
				'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
				'aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
				className
			)}
			{...props}
		/>
	)
}

export { Textarea }
