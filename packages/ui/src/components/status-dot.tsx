import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import {
	CheckIcon,
	InfoIcon,
	type LucideIcon,
	MinusIcon,
	TriangleAlertIcon,
	XIcon
} from 'lucide-react'
import { cn } from '../lib/cn'

const statusDotVariants = cva('inline-flex shrink-0 items-center justify-center', {
	variants: {
		variant: {
			halo: 'rounded-full bg-current/15',
			icon: ''
		},
		size: {
			sm: 'size-2 [&>[data-slot=status-dot-core]]:size-1 [&>svg]:size-2',
			default: 'size-3 [&>[data-slot=status-dot-core]]:size-1.5 [&>svg]:size-3'
		},
		status: {
			success: 'text-success',
			warning: 'text-warning',
			destructive: 'text-destructive',
			neutral: 'text-muted-foreground-icon',
			caution: 'text-score-caution',
			info: 'text-info'
		}
	},
	defaultVariants: {
		variant: 'halo',
		size: 'default',
		status: 'success'
	}
})

type StatusDotStatus = NonNullable<VariantProps<typeof statusDotVariants>['status']>
type StatusDotVariant = NonNullable<VariantProps<typeof statusDotVariants>['variant']>

const statusIconMap = {
	success: CheckIcon,
	warning: TriangleAlertIcon,
	destructive: XIcon,
	neutral: MinusIcon,
	caution: TriangleAlertIcon,
	info: InfoIcon
} satisfies Record<StatusDotStatus, LucideIcon>

type StatusDotProps = Omit<React.ComponentProps<'span'>, 'children'> &
	VariantProps<typeof statusDotVariants> & {
		'aria-label'?: string
	}

function StatusDot({
	className,
	size = 'default',
	status = 'success',
	variant = 'halo',
	'aria-label': ariaLabel,
	...props
}: StatusDotProps) {
	const normalizedSize = size ?? 'default'
	const normalizedStatus = status ?? 'success'
	const normalizedVariant = variant ?? 'halo'
	const Icon = statusIconMap[normalizedStatus]

	return (
		<span
			data-slot='status-dot'
			role={ariaLabel ? 'img' : undefined}
			aria-hidden={ariaLabel ? undefined : true}
			aria-label={ariaLabel}
			className={cn(
				statusDotVariants({
					size: normalizedSize,
					status: normalizedStatus,
					variant: normalizedVariant
				}),
				className
			)}
			{...props}>
			{normalizedVariant === 'icon' ? (
				<Icon aria-hidden='true' className='stroke-[2.5]' />
			) : (
				<span data-slot='status-dot-core' className='rounded-full bg-current' />
			)}
		</span>
	)
}

export { StatusDot, statusDotVariants }
export type { StatusDotProps, StatusDotStatus, StatusDotVariant }
