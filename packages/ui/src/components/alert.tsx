/**
 * Redesigned Alert (Figma UI Refresh).
 *
 * Separate from `src/components/ui/alert.tsx` because the refresh changes
 * spacing (px-2.5 py-2 vs px-4 py-3), destructive token mapping
 * (bg-card + text-destructive vs bg-destructive-foreground), and adds
 * warning/success-bg/destructive-bg variants — all breaking for the 2
 * existing consumers that pass custom classes tuned to the old look.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const alertVariants = cva(
	'group/alert relative grid w-full gap-y-0.5 rounded-lg shadow-xs px-2.5 py-2 text-left text-sm items-start has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-24 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 has-[[data-slot=alert-title]~[data-slot=alert-description]]:*:[svg]:row-span-2 *:[svg]:size-4 *:[svg]:translate-y-px *:[svg]:text-current',
	{
		variants: {
			variant: {
				default:
					'bg-card text-card-foreground [&>svg]:text-muted-foreground-icon *:data-[slot=alert-description]:text-muted-foreground',
				destructive:
					'bg-card border-border border text-destructive [&>svg]:text-destructive *:data-[slot=alert-description]:text-destructive/90',
				warning:
					'bg-card border-border border text-warning-foreground [&>svg]:text-warning-foreground *:data-[slot=alert-description]:text-warning-foreground/90',
				'success-bg':
					'bg-success-bg border-success border text-success-foreground [&>svg]:text-success-foreground *:data-[slot=alert-description]:text-success-foreground/90',
				'destructive-bg':
					'bg-destructive-bg border-destructive border text-destructive [&>svg]:text-destructive *:data-[slot=alert-description]:text-destructive/90'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function Alert({
	className,
	variant,
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
	return (
		<div
			data-slot='alert'
			role='alert'
			className={cn(alertVariants({ variant }), className)}
			{...props}
		/>
	)
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='alert-title'
			className={cn(
				'col-start-2 min-h-4 truncate font-medium tracking-tight group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='alert-description'
			className={cn(
				'col-start-2 grid justify-items-start gap-1 text-sm group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_p]:leading-relaxed [&_p:not(:last-child)]:mb-4',
				className
			)}
			{...props}
		/>
	)
}

/** Centred beside a single line of text; level with the title when a description follows it. */
function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='alert-action'
			className={cn(
				'absolute top-1/2 right-3 -translate-y-1/2 group-has-[[data-slot=alert-title]~[data-slot=alert-description]]/alert:top-2.5 group-has-[[data-slot=alert-title]~[data-slot=alert-description]]/alert:translate-y-0',
				className
			)}
			{...props}
		/>
	)
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
