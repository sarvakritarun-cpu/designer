/**
 * Redesigned Input (Figma UI Refresh).
 *
 * Separate from `src/components/ui/input.tsx` because the refresh changes
 * focus treatment (ring-[3px] vs ring-1), padding (px-2.5 py-1 vs px-3 py-2),
 * and text sizing (text-sm leading-[18px] vs text-base md:text-sm) — all
 * breaking for the ~22 existing consumers tuned to the old look.
 *
 * Project-specific tokens (h-8, rounded-lg, bg-light, select-text) are
 * preserved here so new screens can adopt incrementally without losing parity.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from '../lib/cn'

const inputVariants = cva(
	'file:text-foreground text-foreground placeholder:text-muted-foreground flex h-8 w-full min-w-0 rounded-lg bg-field-control px-2.5 py-1 text-sm leading-[18px] shadow-ring-input transition-[color,box-shadow] outline-none select-text focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
	{
		variants: {
			variant: {
				default: '',
				time: 'appearance-none tabular-nums [accent-color:var(--color-primary)] [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none [&::-webkit-datetime-edit-fields-wrapper]:bg-transparent [&::-webkit-datetime-edit-hour-field:focus]:bg-primary [&::-webkit-datetime-edit-hour-field:focus]:text-primary-foreground [&::-webkit-datetime-edit-minute-field:focus]:bg-primary [&::-webkit-datetime-edit-minute-field:focus]:text-primary-foreground [&::-webkit-datetime-edit-second-field:focus]:bg-primary [&::-webkit-datetime-edit-second-field:focus]:text-primary-foreground [&::-webkit-datetime-edit-ampm-field:focus]:bg-primary [&::-webkit-datetime-edit-ampm-field:focus]:text-primary-foreground'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

export type InputProps = React.ComponentProps<'input'> &
	VariantProps<typeof inputVariants>

function Input({ className, type, variant, ...props }: InputProps) {
	return (
		<InputPrimitive
			type={type}
			data-slot='input'
			className={cn(inputVariants({ variant }), className)}
			{...props}
		/>
	)
}

export { Input, inputVariants }
