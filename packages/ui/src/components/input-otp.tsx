'use client'

/**
 * InputOTP — one-time-code field (Figma UI Refresh · Auth verify screens).
 *
 * Wraps the `input-otp` package with the design-system look: 32px square slots,
 * `card` fill, ring-input border, per-group rounding, and a `Minus` separator
 * between groups. Consumed by the auth verify screens (2·3-digit groups).
 */
import * as React from 'react'
import { OTPInput, OTPInputContext } from 'input-otp'
import { Minus } from 'lucide-react'
import { cn } from '../lib/cn'

function InputOTP({
	className,
	containerClassName,
	...props
}: React.ComponentProps<typeof OTPInput> & {
	containerClassName?: string
}) {
	return (
		<OTPInput
			data-slot='input-otp'
			containerClassName={cn(
				'flex items-center gap-2 has-disabled:opacity-50',
				containerClassName
			)}
			className={cn('disabled:cursor-not-allowed', className)}
			{...props}
		/>
	)
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='input-otp-group'
			className={cn('flex items-center', className)}
			{...props}
		/>
	)
}

function InputOTPSlot({
	index,
	className,
	...props
}: React.ComponentProps<'div'> & { index: number }) {
	const context = React.useContext(OTPInputContext)
	const { char, hasFakeCaret, isActive } = context?.slots[index] ?? {}

	return (
		<div
			data-slot='input-otp-slot'
			data-active={isActive}
			className={cn(
				'border-input bg-card text-foreground relative flex size-8 items-center justify-center border-y border-r text-sm shadow-xs transition-all outline-none',
				'first:rounded-l-lg first:border-l last:rounded-r-lg',
				'data-[active=true]:border-ring data-[active=true]:ring-ring/50 data-[active=true]:z-10 data-[active=true]:ring-[3px]',
				className
			)}
			{...props}>
			{char}
			{hasFakeCaret && (
				<div className='pointer-events-none absolute inset-0 flex items-center justify-center'>
					<div className='animate-caret-blink bg-foreground h-4 w-px duration-1000' />
				</div>
			)}
		</div>
	)
}

function InputOTPSeparator({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='input-otp-separator'
			role='separator'
			className={cn('text-muted-foreground-subtle', className)}
			{...props}>
			<Minus className='size-6' />
		</div>
	)
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
