import type * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const spinnerVariants = cva(
	'inline-grid shrink-0 place-content-center pointer-events-none text-current',
	{
		variants: {
			size: {
				'2': 'size-2',
				'3': 'size-3',
				'3.5': 'size-3.5',
				'4': 'size-4',
				'5': 'size-5',
				'6': 'size-6',
				'8': 'size-8'
			}
		},
		defaultVariants: {
			size: '3.5'
		}
	}
)

type SpinnerSize = NonNullable<VariantProps<typeof spinnerVariants>['size']>

const GOLDEN_RATIO = 0.618033988749895
const fractional = (value: number) => value - Math.floor(value)

/* Phases derive from the cell index, never from randomness, so two spinners
   stay in step and a re-render never reshuffles the field. */
const cellPhases = (n: number) =>
	Array.from({ length: n * n }, (_, index) => {
		const diagonal = (Math.floor(index / n) + (index % n)) / (2 * (n - 1))
		return fractional(diagonal + fractional((index + 1) * GOLDEN_RATIO) * 0.45)
	})

const grid = (n: number, dot: number, phases = cellPhases(n)) => ({
	n,
	dot,
	phases,
	cellClass: `spinner-cell spinner-cell-${n}`
})

/* Four cells cannot carry the diagonal sweep, and evenly spaced quarters read
   as a rotation, so the 2×2 gets a hand-set spread. */
const MATRIX = {
	'2': grid(2, 3, [0, 0.55, 0.3, 0.8]),
	'3': grid(3, 3),
	'3.5': grid(5, 2),
	'4': grid(5, 2),
	'5': grid(7, 2),
	'6': grid(5, 4),
	'8': grid(7, 3)
} satisfies Record<SpinnerSize, ReturnType<typeof grid>>

type SpinnerProps = React.ComponentProps<'span'> &
	VariantProps<typeof spinnerVariants> & {
		animated?: boolean
	}

function Spinner({
	className,
	size,
	animated = true,
	'aria-label': ariaLabel = 'Loading',
	...props
}: SpinnerProps) {
	const { n, dot, phases, cellClass } = MATRIX[size ?? '3.5']
	const cell = animated ? `bg-current ${cellClass}` : 'bg-current'

	return (
		<span
			role='status'
			aria-label={ariaLabel}
			data-slot='spinner'
			className={cn(spinnerVariants({ size }), className)}
			{...props}>
			<span
				aria-hidden
				className='grid gap-px'
				style={{ gridTemplateColumns: `repeat(${n}, ${dot}px)`, gridAutoRows: dot }}>
				{phases.map((phase, index) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed-length matrix, cells never reorder
						key={index}
						className={cell}
						style={
							{
								/* Keyframes outrank inline styles while running, so this is the
								   rest pose the cell falls back to when animation is cut. */
								opacity: 0.1 + (1 - phase) * 0.55,
								'--spinner-phase': phase
							} as React.CSSProperties
						}
					/>
				))}
			</span>
		</span>
	)
}

export { Spinner, spinnerVariants }
export type { SpinnerProps }
