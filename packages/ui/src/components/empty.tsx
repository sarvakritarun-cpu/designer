import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'
import { EmptyStateAnimatedPreview, PreviewCardReveal } from './empty-animated-preview'
import { EmptyFigure } from './empty-figures'

function EmptyStateRoot({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty-state-root'
			className={cn(
				'flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl p-6 text-center text-balance',
				className
			)}
			{...props}
		/>
	)
}

function Empty({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty'
			className={cn(
				'flex w-full max-w-[308px] min-w-0 flex-col items-center justify-center gap-4 rounded-xl p-6 text-center text-balance',
				className
			)}
			{...props}
		/>
	)
}

function EmptyHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty-header'
			className={cn(
				'flex w-full max-w-sm flex-col items-center gap-2.5 text-center text-balance',
				className
			)}
			{...props}
		/>
	)
}

const emptyMediaVariants = cva(
	'flex shrink-0 items-center justify-center text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default: 'bg-transparent',
				icon: 'relative h-10 w-11',
				destructive: 'relative h-10 w-11 text-destructive',
				avatar: 'size-12 overflow-hidden rounded-full bg-muted',
				'avatar-group':
					'-space-x-2 bg-transparent *:data-[slot=avatar]:border-2 *:data-[slot=avatar]:border-background'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

export type EmptyMediaProps = React.ComponentProps<'div'> &
	VariantProps<typeof emptyMediaVariants> & {
		icon?: React.ElementType<React.SVGProps<SVGSVGElement>>
	}

function EmptyMediaIcon({
	children,
	icon: Icon
}: Pick<EmptyMediaProps, 'children' | 'icon'>) {
	if (children) return children
	if (!Icon) return null
	return <Icon aria-hidden />
}

// Three outlined tiles receding up and to the right: line greys, or red tints for a failure.
const LINE_STACK_TONE = {
	neutral: {
		fill: 'fill-card',
		tiles: ['stroke-illo-line-lo', 'stroke-illo-line-mid', 'stroke-illo-line-edge']
	},
	destructive: {
		fill: 'fill-destructive-bg',
		tiles: [
			'stroke-[color-mix(in_oklch,var(--destructive)_22%,var(--card))]',
			'stroke-[color-mix(in_oklch,var(--destructive)_40%,var(--card))]',
			'stroke-[color-mix(in_oklch,var(--destructive)_65%,var(--card))]'
		]
	}
} as const

const LINE_STACK_OFFSETS = [12.5, 8.5, 4.5] as const

function EmptyMediaLineStack({
	children,
	icon,
	tone
}: Pick<EmptyMediaProps, 'children' | 'icon'> & { tone: keyof typeof LINE_STACK_TONE }) {
	const { fill, tiles } = LINE_STACK_TONE[tone]
	return (
		<>
			<svg
				viewBox='0 0 44 40'
				aria-hidden
				className='absolute inset-0 size-full overflow-visible fill-card'>
				{LINE_STACK_OFFSETS.map((x, index) => (
					<rect
						key={x}
						x={x}
						y={13 - x}
						width='31'
						height='31'
						rx='8'
						className={cn(tiles[index], index === 2 && fill)}
					/>
				))}
			</svg>
			<span className='absolute top-2 left-1 flex size-8 items-center justify-center [&_svg:not([class*="size-"])]:size-4'>
				<EmptyMediaIcon icon={icon}>{children}</EmptyMediaIcon>
			</span>
		</>
	)
}

function EmptyMedia({ children, className, icon, variant, ...props }: EmptyMediaProps) {
	const content =
		variant === 'icon' || variant === 'destructive' ? (
			<EmptyMediaLineStack
				icon={icon}
				tone={variant === 'icon' ? 'neutral' : 'destructive'}>
				{children}
			</EmptyMediaLineStack>
		) : (
			<EmptyMediaIcon icon={icon}>{children}</EmptyMediaIcon>
		)

	return (
		<div
			data-slot='empty-media'
			data-variant={variant}
			className={cn(emptyMediaVariants({ variant }), className)}
			{...props}>
			{content}
		</div>
	)
}

function EmptyTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty-title'
			className={cn(
				'w-full text-sm leading-[18px] font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}

const emptyDescriptionVariants = cva(
	'w-full text-sm leading-[1.625] text-muted-foreground [&>a:hover]:text-foreground [&>a]:underline [&>a]:underline-offset-4',
	{
		variants: {
			measure: {
				default: '',
				wide: 'max-w-sm'
			}
		},
		defaultVariants: {
			measure: 'default'
		}
	}
)

function EmptyDescription({
	className,
	measure,
	...props
}: React.ComponentProps<'p'> & VariantProps<typeof emptyDescriptionVariants>) {
	return (
		<p
			data-slot='empty-description'
			className={cn(emptyDescriptionVariants({ measure }), className)}
			{...props}
		/>
	)
}

function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty-content'
			className={cn(
				'flex w-full max-w-sm min-w-0 flex-col items-center gap-4 text-sm text-balance',
				className
			)}
			{...props}
		/>
	)
}

function EmptyStateActions({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='empty-state-actions'
			className={cn('flex flex-wrap items-center justify-center gap-3', className)}
			{...props}
		/>
	)
}

const EmptyState = {
	Root: EmptyStateRoot,
	Header: EmptyHeader,
	Icon: EmptyMedia,
	Media: EmptyMedia,
	Figure: EmptyFigure,
	Title: EmptyTitle,
	Description: EmptyDescription,
	Content: EmptyContent,
	Actions: EmptyStateActions,
	AnimatedPreview: EmptyStateAnimatedPreview,
	PreviewCardReveal
}

export {
	Empty,
	EmptyHeader,
	EmptyTitle,
	EmptyDescription,
	EmptyContent,
	EmptyMedia,
	EmptyFigure,
	EmptyStateRoot,
	EmptyStateActions,
	EmptyStateAnimatedPreview,
	PreviewCardReveal,
	EmptyState
}
