import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { XIcon } from 'lucide-react'
import { cn } from '../lib/cn'
import { Text } from './text'

const filterChipChoiceVariants = cva(
	'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
	{
		variants: {
			state: {
				active: 'bg-primary text-primary-foreground',
				idle: 'border border-border bg-background text-foreground hover:bg-accent'
			},
			size: {
				default: 'h-[26px] px-2.5',
				multiline: 'h-auto max-w-full min-w-0 shrink px-2.5 py-1.5 text-left'
			}
		},
		defaultVariants: {
			state: 'active',
			size: 'default'
		}
	}
)

type FilterChipChoiceProps = Omit<React.ComponentProps<'button'>, 'children'> &
	VariantProps<typeof filterChipChoiceVariants> & {
		children?: React.ReactNode
		count?: React.ReactNode
		label?: React.ReactNode
	}

function FilterChipChoice({
	children,
	className,
	count,
	label,
	size,
	state,
	type = 'button',
	...props
}: FilterChipChoiceProps) {
	return (
		<button
			type={type}
			data-slot='filter-chip-choice'
			data-state={state ?? 'active'}
			className={cn(filterChipChoiceVariants({ size, state }), className)}
			{...props}>
			{children ?? (
				<>
					<Text
						as='span'
						variant='xs'
						weight='medium'
						tone='inherit'
						className='shrink-0 whitespace-nowrap'>
						{label}
					</Text>
					<Text
						as='span'
						variant='xs'
						weight='medium'
						numeric
						tone={(state ?? 'active') === 'idle' ? 'muted' : 'inherit'}
						className='shrink-0 whitespace-nowrap'>
						{count}
					</Text>
				</>
			)}
		</button>
	)
}

function FilterChip({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='filter-chip'
			className={cn(
				'inline-flex h-7 min-w-0 items-stretch overflow-hidden rounded-md border border-border bg-card',
				className
			)}
			{...props}
		/>
	)
}

function FilterChipMuted({
	className,
	children,
	...props
}: React.ComponentProps<'span'>) {
	return (
		<Text
			as='span'
			variant='xs'
			tone='muted'
			data-slot='filter-chip-muted'
			className={cn('flex min-w-0 items-center px-2', className)}
			{...props}>
			{children}
		</Text>
	)
}

function FilterChipValue({
	className,
	children,
	...props
}: React.ComponentProps<'span'>) {
	return (
		<Text
			as='span'
			variant='xs'
			weight='medium'
			data-slot='filter-chip-value'
			className={cn('flex min-w-0 items-center px-2', className)}
			{...props}>
			{children}
		</Text>
	)
}

function FilterChipButton({
	className,
	children,
	type = 'button',
	...props
}: React.ComponentProps<'button'>) {
	return (
		<button
			type={type}
			data-slot='filter-chip-button'
			className={cn(
				'flex min-w-0 items-center border-s border-border px-2 text-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
				className
			)}
			{...props}>
			<Text as='span' variant='xs' weight='medium' className='truncate'>
				{children}
			</Text>
		</button>
	)
}

function FilterChipRemove({
	className,
	children,
	type = 'button',
	'aria-label': ariaLabel = 'Remove filter',
	...props
}: React.ComponentProps<'button'>) {
	return (
		<button
			type={type}
			aria-label={ariaLabel}
			data-slot='filter-chip-remove'
			className={cn(
				'flex w-7 shrink-0 items-center justify-center border-s border-border text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5',
				className
			)}
			{...props}>
			{children ?? <XIcon aria-hidden />}
		</button>
	)
}

function FilterChipConnector({
	className,
	children,
	...props
}: React.ComponentProps<'span'>) {
	return (
		<Text
			as='span'
			variant='xs'
			weight='medium'
			tone='muted'
			data-slot='filter-chip-connector'
			className={cn(
				'flex items-center border-x border-border bg-card-muted px-1.5 uppercase',
				className
			)}
			{...props}>
			{children}
		</Text>
	)
}

export {
	FilterChip,
	FilterChipButton,
	FilterChipChoice,
	FilterChipConnector,
	FilterChipMuted,
	FilterChipRemove,
	FilterChipValue
}

export type { FilterChipChoiceProps }
