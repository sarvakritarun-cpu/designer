/**
 * Redesigned Card (Figma UI Refresh).
 *
 * Separate from `src/components/ui/card.tsx` because the refresh changes
 * border treatment (ring-1 ring-foreground/10 vs plain border), radius
 * (rounded-lg vs rounded-xl), spacing (--card-spacing vs hardcoded px-6/py-6)
 * and footer styling (border-t bg-muted/50) — all breaking for the existing
 * consumers tuned to the old look. Card is the Settings surface; a sectioned
 * surface anywhere else is a Frame.
 */
import * as React from 'react'
import { cn } from '../lib/cn'

function Card({
	className,
	radius = 'lg',
	size = 'default',
	variant = 'default',
	...props
}: React.ComponentProps<'div'> & {
	radius?: 'lg' | 'xl'
	size?: 'default' | 'sm'
	variant?: 'default' | 'destructive'
}) {
	return (
		<div
			data-slot='card'
			data-radius={radius}
			data-size={size}
			className={cn(
				'group/card text-card-foreground flex flex-col overflow-hidden bg-card text-sm shadow-ring-xs [--card-spacing:1rem] data-[size=sm]:[--card-spacing:0.75rem]',
				radius === 'xl' ? 'rounded-xl' : 'rounded-lg',
				variant === 'destructive' && 'ring-1 ring-destructive',
				'has-[>img:first-child]:pt-0',
				radius === 'xl'
					? 'has-[>img:first-child]:*:first-child:rounded-t-xl'
					: 'has-[>img:first-child]:*:first-child:rounded-t-lg',
				className
			)}
			{...props}
		/>
	)
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-header'
			className={cn(
				'@container/card-header group/card-header grid auto-rows-min items-start gap-1.5 p-(--card-spacing) [.border-b]:pb-(--card-spacing)',
				'has-data-[slot=card-action]:grid-cols-[1fr_auto]',
				'has-data-[slot=card-description]:grid-rows-[auto_auto]',
				className
			)}
			{...props}
		/>
	)
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-title'
			className={cn(
				'text-base leading-normal font-medium group-data-[size=sm]/card:text-sm',
				className
			)}
			{...props}
		/>
	)
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-description'
			className={cn('text-muted-foreground text-sm', className)}
			{...props}
		/>
	)
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-action'
			className={cn(
				'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
				className
			)}
			{...props}
		/>
	)
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-content'
			className={cn(
				'px-(--card-spacing) pb-(--card-spacing) first:pt-(--card-spacing)',
				className
			)}
			{...props}
		/>
	)
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='card-footer'
			className={cn(
				'flex items-center border-t bg-muted/50 p-(--card-spacing)',
				className
			)}
			{...props}
		/>
	)
}

export {
	Card,
	CardHeader,
	CardFooter,
	CardTitle,
	CardAction,
	CardDescription,
	CardContent
}
