import { type VariantProps, cva } from 'class-variance-authority'
import { Progress as ProgressPrimitive } from '@base-ui/react/progress'
import { cn } from '../lib/cn'

const progressIndicatorVariants = cva(
	'h-full rounded-[3px] transition-[width,background-color] data-indeterminate:animate-pulse',
	{
		variants: {
			score: {
				default: 'bg-foreground',
				success: 'bg-success',
				warning: 'bg-warning',
				caution: 'bg-score-caution',
				destructive: 'bg-destructive'
			}
		},
		defaultVariants: {
			score: 'default'
		}
	}
)

type ProgressScore = NonNullable<VariantProps<typeof progressIndicatorVariants>['score']>

/*
 * One tick of the segmented track, repeated across it: a 3px pill in a 5px tile,
 * leaving a 2px gap. A `repeating-linear-gradient` cannot round the shape it
 * cuts, and an SVG tile can — matching the round caps on ScoreRing's segments,
 * which are the same idea drawn radially.
 *
 * Carried in `style` rather than the cva string because a data URI is all the
 * characters Tailwind's arbitrary-value syntax treats as delimiters.
 */
const SEGMENTED_TICK_MASK =
	"url(\"data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='5'%20height='6'%3E%3Crect%20width='3'%20height='6'%20rx='1.5'%20fill='%23000'/%3E%3C/svg%3E\")"

const progressTrackVariants = cva(
	'relative flex w-full items-center overflow-hidden bg-track',
	{
		variants: {
			size: {
				default: 'h-[6px]',
				sm: 'h-1'
			},
			// `segmented` masks the track into ticks rather than rendering one element
			// per tick. The indicator underneath stays a continuous fill, so a tick the
			// value lands inside is partially filled for free, `segments` runs still
			// show through in their own colours, and the tick count follows the
			// available width. `SEGMENTED_TICK_MASK` supplies the tile.
			variant: {
				bar: 'rounded-[3px]',
				segmented: '[mask-repeat:repeat-x] [mask-size:5px_100%]'
			}
		},
		defaultVariants: {
			size: 'default',
			variant: 'bar'
		}
	}
)

type ProgressTrackVariant = NonNullable<
	VariantProps<typeof progressTrackVariants>['variant']
>

type ProgressTrackSize = NonNullable<VariantProps<typeof progressTrackVariants>['size']>

type ProgressSegment = {
	score: ProgressScore
	value: number
}

type ProgressProps = ProgressPrimitive.Root.Props & {
	score?: ProgressScore
	/**
	 * Proportional runs for a composition bar — each carries its own score
	 * colour, e.g. organic / features / ads. Replaces the single indicator; keep
	 * `value` set to the total filled share so the accessible value still reads.
	 */
	segments?: ProgressSegment[]
	trackSize?: ProgressTrackSize
	trackVariant?: ProgressTrackVariant
	trackClassName?: string
	indicatorClassName?: string
}

function Progress({
	className,
	children,
	value,
	score = 'default',
	segments,
	trackSize = 'default',
	trackVariant = 'bar',
	trackClassName,
	indicatorClassName,
	...props
}: ProgressProps) {
	return (
		<ProgressPrimitive.Root
			value={value}
			data-slot='progress'
			data-score={score}
			className={cn('flex flex-wrap gap-3', className)}
			{...props}>
			{children}
			<ProgressTrack size={trackSize} variant={trackVariant} className={trackClassName}>
				{segments?.length ? (
					<div className='flex h-full w-full'>
						{segments.map((segment) => (
							<div
								key={segment.score}
								style={{ width: `${segment.value}%` }}
								className={cn(
									progressIndicatorVariants({ score: segment.score }),
									'rounded-none'
								)}
							/>
						))}
					</div>
				) : (
					<ProgressIndicator score={score} className={indicatorClassName} />
				)}
			</ProgressTrack>
		</ProgressPrimitive.Root>
	)
}

type ProgressTrackProps = ProgressPrimitive.Track.Props &
	VariantProps<typeof progressTrackVariants>

function ProgressTrack({
	className,
	size = 'default',
	style,
	variant = 'bar',
	...props
}: ProgressTrackProps) {
	return (
		<ProgressPrimitive.Track
			data-slot='progress-track'
			data-size={size}
			data-variant={variant}
			className={cn(progressTrackVariants({ size, variant }), className)}
			style={
				variant === 'segmented' ? { maskImage: SEGMENTED_TICK_MASK, ...style } : style
			}
			{...props}
		/>
	)
}

type ProgressIndicatorProps = ProgressPrimitive.Indicator.Props &
	VariantProps<typeof progressIndicatorVariants>

function ProgressIndicator({
	className,
	score = 'default',
	...props
}: ProgressIndicatorProps) {
	return (
		<ProgressPrimitive.Indicator
			data-slot='progress-indicator'
			data-score={score}
			className={cn(progressIndicatorVariants({ score }), className)}
			{...props}
		/>
	)
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
	return (
		<ProgressPrimitive.Label
			data-slot='progress-label'
			className={cn('text-sm leading-[18px] font-medium', className)}
			{...props}
		/>
	)
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
	return (
		<ProgressPrimitive.Value
			data-slot='progress-value'
			className={cn(
				'ml-auto text-sm leading-[18px] text-muted-foreground tabular-nums',
				className
			)}
			{...props}
		/>
	)
}

export {
	Progress,
	ProgressTrack,
	ProgressIndicator,
	ProgressLabel,
	ProgressValue,
	progressIndicatorVariants,
	progressTrackVariants
}
export type { ProgressScore, ProgressSegment, ProgressTrackSize, ProgressTrackVariant }
