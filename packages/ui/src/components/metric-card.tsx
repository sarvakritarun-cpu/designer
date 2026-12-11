import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { ArrowDown, ArrowRight, ArrowUp, Info } from 'lucide-react'
import { motion } from 'motion/react'
import { transitions } from '../lib/animation'
import { cn } from '../lib/cn'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

export type MetricDeltaDirection = 'up' | 'down' | 'neutral'

export interface MetricDelta {
	value: string
	direction: MetricDeltaDirection
}

const metricCardVariants = cva(
	'group/metric-card relative flex flex-col gap-1 rounded-lg border bg-card px-3 py-2.5 text-card-foreground shadow-xs outline-none transition-colors text-left',
	{
		variants: {
			interactive: {
				true: 'cursor-pointer hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50'
			},
			selected: {
				true: 'border-transparent bg-card ring-0 shadow-none'
			}
		}
	}
)

const deltaVariants = cva(
	'inline-flex items-center gap-0.5 text-xs font-medium tabular-nums',
	{
		variants: {
			intent: {
				success: 'text-success',
				destructive: 'text-destructive',
				neutral: 'text-muted-foreground'
			}
		},
		defaultVariants: {
			intent: 'neutral'
		}
	}
)

function resolveIntent(
	direction: MetricDeltaDirection,
	invertIntent: boolean
): 'success' | 'destructive' | 'neutral' {
	if (direction === 'neutral') return 'neutral'
	if (direction === 'up') return invertIntent ? 'destructive' : 'success'
	return invertIntent ? 'success' : 'destructive'
}

function DeltaIcon({ direction }: { direction: MetricDeltaDirection }) {
	if (direction === 'up') return <ArrowUp className='size-3' />
	if (direction === 'down') return <ArrowDown className='size-3' />
	return <ArrowRight className='size-3' />
}

const selectionIndicator = (
	<motion.span
		layoutId='metric-card-selection'
		layout='position'
		className='pointer-events-none absolute inset-0 rounded-lg border border-foreground/70 bg-accent/30 shadow-xs ring-2 ring-foreground/15'
		transition={transitions.indicator}
		aria-hidden
	/>
)

export interface MetricCardProps
	extends
		Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'>,
		VariantProps<typeof metricCardVariants> {
	label: string
	value: React.ReactNode
	delta?: MetricDelta
	invertIntent?: boolean
	sparkline?: React.ReactNode
	tooltip?: string
}

export function MetricCard({
	label,
	value,
	delta,
	invertIntent = false,
	sparkline,
	tooltip,
	selected,
	onClick,
	className,
	type = 'button',
	...rest
}: MetricCardProps) {
	const interactive = !!onClick
	const intent = delta ? resolveIntent(delta.direction, invertIntent) : 'neutral'

	const content = (
		<>
			<div className='flex items-center justify-between gap-1'>
				<span className='truncate text-xs font-medium text-muted-foreground'>
					{label}
				</span>
				{tooltip ? (
					<Tooltip>
						<TooltipTrigger
							render={(props) => (
								<Info {...props} className='size-3 shrink-0 text-muted-foreground/70' />
							)}
						/>
						<TooltipContent className='max-w-45' side='left'>
							{tooltip}
						</TooltipContent>
					</Tooltip>
				) : null}
			</div>
			<div className='flex items-end justify-between gap-2'>
				<span className='block text-lg font-semibold leading-tight tabular-nums text-foreground'>
					{value}
				</span>
				{sparkline ? (
					<div className='pointer-events-none h-6 w-14 shrink-0'>{sparkline}</div>
				) : null}
			</div>
			{delta ? (
				<span className={cn(deltaVariants({ intent }))}>
					<DeltaIcon direction={delta.direction} />
					<span>{delta.value}</span>
				</span>
			) : null}
		</>
	)

	if (interactive) {
		return (
			<button
				type={type}
				onClick={onClick}
				data-selected={selected ? 'true' : undefined}
				className={cn(metricCardVariants({ interactive: true, selected }), className)}
				{...rest}>
				{selected ? selectionIndicator : null}
				<div className='relative z-10 flex flex-col gap-1'>{content}</div>
			</button>
		)
	}

	return (
		<div
			data-selected={selected ? 'true' : undefined}
			className={cn(metricCardVariants({ selected }), className)}>
			{selected ? selectionIndicator : null}
			<div className='relative z-10 flex flex-col gap-1'>{content}</div>
		</div>
	)
}
