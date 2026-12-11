/**
 * Redesigned Skeleton (Figma UI Refresh).
 *
 * Separate from `src/components/ui/skeleton.tsx` because the refresh changes
 * the base token from muted to accent and adds structured layout variants.
 * Existing custom skeleton usages keep the legacy primitive until they opt in.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const skeletonBlockVariants = cva('animate-pulse bg-accent', {
	variants: {
		shape: {
			default: 'rounded-md',
			pill: 'rounded-full',
			circle: 'rounded-full'
		},
		// Text rungs are the type scale's line boxes; the rest are the control
		// heights a block stands in for, so a skeleton row measures what loads.
		size: {
			xs: 'h-4',
			sm: 'h-4.5',
			base: 'h-5.5',
			lg: 'h-6',
			'2xl': 'h-8',
			badge: 'h-5',
			'control-sm': 'h-7',
			control: 'h-8'
		}
	},
	defaultVariants: {
		shape: 'default'
	}
})

const skeletonVariants = cva('flex relative', {
	variants: {
		variant: {
			card: 'w-[334px] flex-col items-start justify-center gap-6',
			text: 'flex-col items-start justify-center gap-4',
			form: 'flex-col items-start justify-center gap-3',
			table: 'w-[153px] flex-col items-start justify-center gap-4',
			icon: 'size-4 shrink-0',
			profile: 'items-center gap-4'
		}
	},
	defaultVariants: {
		variant: 'text'
	}
})

type SkeletonBlockProps = React.ComponentProps<'div'> &
	VariantProps<typeof skeletonBlockVariants>

function SkeletonBlock({
	className,
	shape,
	size,
	'aria-hidden': ariaHidden = true,
	...props
}: SkeletonBlockProps) {
	return (
		<div
			data-slot='skeleton-block'
			aria-hidden={ariaHidden}
			className={cn(skeletonBlockVariants({ shape, size }), className)}
			{...props}
		/>
	)
}

type SkeletonParagraphProps = React.ComponentProps<'div'> & {
	lines?: 2 | 5
	variant?: 'text' | 'card' | 'form' | 'table' | 'icon' | 'profile'
}

function SkeletonParagraph({
	className,
	lines = 2,
	variant = 'text',
	...props
}: SkeletonParagraphProps) {
	const isForm = variant === 'form'
	const isText = variant === 'text'
	const lineClassName =
		isForm || isText ? `first:w-full last:w-[calc(100%-30px)]` : 'w-full'
	const secondLineSize = isForm ? 'control' : 'xs'

	return (
		<div
			data-slot='skeleton-paragraph'
			className={cn('flex w-28 flex-col items-start gap-2', isForm && 'gap-3', className)}
			{...props}>
			<SkeletonBlock size='xs' className={cn('shrink-0', lineClassName)} />
			<SkeletonBlock size={secondLineSize} className={cn('shrink-0', lineClassName)} />
			{lines === 5
				? Array.from({ length: 3 }).map((_, index) => (
						<SkeletonBlock key={index} size='xs' className='w-full shrink-0' />
					))
				: null}
		</div>
	)
}

type SkeletonProps = React.ComponentProps<'div'> &
	VariantProps<typeof skeletonVariants> & {
		animated?: boolean
		innerClassName?: string
	}

function Skeleton({
	animated = true,
	className,
	innerClassName,
	variant = 'text',
	'aria-hidden': ariaHidden = true,
	...props
}: SkeletonProps) {
	return (
		<div
			data-slot='skeleton'
			aria-hidden={ariaHidden}
			className={cn(skeletonVariants({ variant }), className)}
			{...props}>
			{variant === 'text' ? (
				<SkeletonParagraph
					variant='text'
					className={cn(
						!animated && '[&_[data-slot=skeleton-block]]:animate-none',
						innerClassName
					)}
				/>
			) : null}
			{variant === 'form' ? (
				<SkeletonParagraph
					variant='form'
					className={cn(
						!animated && '[&_[data-slot=skeleton-block]]:animate-none',
						innerClassName
					)}
				/>
			) : null}
			{variant === 'table' ? (
				<SkeletonParagraph
					lines={5}
					variant='table'
					className={cn(
						!animated && '[&_[data-slot=skeleton-block]]:animate-none',
						innerClassName
					)}
				/>
			) : null}
			{variant === 'card' ? (
				<>
					<SkeletonParagraph
						variant='card'
						className={cn(
							!animated && '[&_[data-slot=skeleton-block]]:animate-none',
							innerClassName
						)}
					/>
					<SkeletonBlock
						className={cn(
							'aspect-[334/334] w-full shrink-0',
							!animated && 'animate-none'
						)}
					/>
				</>
			) : null}
			{variant === 'icon' ? (
				<SkeletonBlock
					shape='circle'
					className={cn('size-4 shrink-0', !animated && 'animate-none', innerClassName)}
				/>
			) : null}
			{variant === 'profile' ? (
				<>
					<SkeletonBlock
						shape='circle'
						className={cn('size-10 shrink-0', !animated && 'animate-none')}
					/>
					<div className='flex shrink-0 flex-col items-start gap-2'>
						<SkeletonBlock
							size='xs'
							className={cn('w-[150px]', !animated && 'animate-none')}
						/>
						<SkeletonBlock
							size='xs'
							className={cn('w-[100px]', !animated && 'animate-none')}
						/>
					</div>
				</>
			) : null}
		</div>
	)
}

export {
	Skeleton,
	SkeletonBlock,
	SkeletonParagraph,
	skeletonBlockVariants,
	skeletonVariants
}
export type { SkeletonBlockProps, SkeletonParagraphProps, SkeletonProps }
