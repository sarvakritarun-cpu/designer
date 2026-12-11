/**
 * Redesigned SegmentedControl (Figma UI Refresh).
 *
 * Kept separate from `src/components/ui/segmented-control.tsx` because the
 * refresh tightens the sizing and color tokens for the pill-style control.
 * The Base UI RadioGroup/Radio behavior and measured motion indicator are
 * preserved for incremental adoption.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { motion } from 'motion/react'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group'
import { useActiveRect } from '../hooks/use-active-rect'
import { springs } from '../lib/animation'
import { cn } from '../lib/cn'

const ATTRIBUTE_FILTER = ['data-checked']

const segmentedControlVariants = cva(
	'relative isolate inline-flex w-fit items-center text-xs leading-4 font-medium',
	{
		variants: {
			variant: {
				default:
					'gap-0.5 rounded-lg border border-border bg-muted p-[3px] text-muted-foreground',
				outline: 'gap-1 border-0 bg-transparent p-0 pr-1 text-foreground',
				'panel-toolbar':
					'w-full gap-0 rounded-none border-0 bg-transparent p-0 text-muted-foreground-icon shadow-none'
			},
			size: {
				xs: '',
				sm: '',
				default: ''
			}
		},
		defaultVariants: {
			variant: 'default',
			size: 'xs'
		}
	}
)

const segmentedControlItemVariants = cva(
	'relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 text-xs leading-4 font-medium whitespace-nowrap outline-none transition-colors select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default:
					"rounded-md text-muted-foreground hover:text-foreground data-[checked]:text-foreground [&_svg:not([class*='size-'])]:size-3",
				outline:
					"rounded-full px-2 py-0.5 text-foreground [&_svg:not([class*='size-'])]:size-3",
				'panel-toolbar':
					'h-7 min-w-7 gap-0 overflow-hidden rounded-md p-0 text-muted-foreground-icon shadow-none ring-0 hover:bg-accent hover:text-foreground focus-visible:ring-0 data-[checked]:bg-accent data-[checked]:text-foreground data-[checked]:shadow-none [&_svg:not([class*="size-"])]:size-3.5'
			},
			size: {
				xs: '',
				sm: '',
				default: ''
			}
		},
		compoundVariants: [
			{ variant: 'default', size: 'xs', class: 'px-1.5 py-0.5' },
			{ variant: 'default', size: 'sm', class: 'px-2 py-[3px]' },
			{ variant: 'default', size: 'default', class: 'px-2.5 py-1.5' }
		],
		defaultVariants: {
			variant: 'default',
			size: 'xs'
		}
	}
)

const segmentedControlIndicatorVariants = cva('pointer-events-none absolute left-0 z-0', {
	variants: {
		variant: {
			default: 'top-[3px] bottom-[3px] rounded-md bg-control shadow-xs',
			outline: 'top-0 bottom-0 rounded-full border border-border bg-background',
			'panel-toolbar': 'hidden'
		},
		size: {
			xs: '',
			sm: '',
			default: ''
		}
	},
	defaultVariants: {
		variant: 'default',
		size: 'xs'
	}
})

type SegmentedControlSize = NonNullable<
	VariantProps<typeof segmentedControlVariants>['size']
>

type SegmentedControlVariant = NonNullable<
	VariantProps<typeof segmentedControlVariants>['variant']
>

type SegmentedControlProps = RadioGroupPrimitive.Props &
	VariantProps<typeof segmentedControlVariants>

type SegmentedControlItemProps = Omit<
	React.ComponentProps<typeof Radio.Root>,
	'children'
> &
	VariantProps<typeof segmentedControlItemVariants> & {
		icon?: React.ReactNode
		children?: React.ReactNode
	}

const SegmentedControlSizeContext = React.createContext<SegmentedControlSize>('xs')
const SegmentedControlVariantContext =
	React.createContext<SegmentedControlVariant>('default')

function SegmentedControl({
	className,
	children,
	size = 'xs',
	variant = 'default',
	value,
	...props
}: SegmentedControlProps) {
	const { containerRef, rect } = useActiveRect(
		value as string | undefined,
		'[data-checked]',
		ATTRIBUTE_FILTER
	)

	return (
		<SegmentedControlSizeContext value={size!}>
			<SegmentedControlVariantContext value={variant!}>
				<RadioGroupPrimitive
					ref={containerRef}
					data-slot='segmented-control'
					data-variant={variant}
					value={value}
					className={cn(segmentedControlVariants({ size, variant }), className)}
					{...props}>
					{rect && variant !== 'panel-toolbar' ? (
						<motion.span
							aria-hidden='true'
							className={segmentedControlIndicatorVariants({ size, variant })}
							initial={false}
							animate={{ x: rect.left, width: rect.width }}
							transition={springs.snappy}
						/>
					) : null}
					{children}
				</RadioGroupPrimitive>
			</SegmentedControlVariantContext>
		</SegmentedControlSizeContext>
	)
}

function SegmentedControlItem({
	className,
	value,
	icon,
	children,
	size,
	variant,
	...props
}: SegmentedControlItemProps) {
	const contextSize = React.use(SegmentedControlSizeContext)
	const contextVariant = React.use(SegmentedControlVariantContext)
	const resolvedSize = size ?? contextSize
	const resolvedVariant = variant ?? contextVariant

	return (
		<Radio.Root
			data-slot='segmented-control-item'
			value={value}
			className={cn(
				segmentedControlItemVariants({ size: resolvedSize, variant: resolvedVariant }),
				className
			)}
			{...props}>
			{icon}
			{children}
		</Radio.Root>
	)
}

export {
	SegmentedControl,
	SegmentedControlItem,
	segmentedControlIndicatorVariants,
	segmentedControlItemVariants,
	segmentedControlVariants
}
export type {
	SegmentedControlItemProps,
	SegmentedControlProps,
	SegmentedControlSize,
	SegmentedControlVariant
}
