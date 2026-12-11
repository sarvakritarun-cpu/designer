/**
 * Redesigned ToggleGroup (Figma UI Refresh).
 *
 * Kept separate from `src/components/ui/toggle-group.tsx` so the legacy
 * segmented-control styling and current consumers are not affected. The motion
 * indicator from the legacy component is available through `indicator`.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { motion } from 'motion/react'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group'
import { useActiveRect } from '../hooks/use-active-rect'
import { springs } from '../lib/animation'
import { cn } from '../lib/cn'

const toggleGroupVariants = cva('flex w-fit items-stretch', {
	variants: {
		variant: {
			default: '',
			spaced: '',
			fill: 'w-full'
		},
		orientation: {
			horizontal: '',
			vertical: 'flex-col items-start'
		}
	},
	compoundVariants: [
		{
			variant: 'default',
			orientation: 'horizontal',
			className:
				'[&>[data-slot=toggle-group-item]:not(:first-child)]:rounded-l-none [&>[data-slot=toggle-group-item]:not(:first-child)]:border-l-0 [&>[data-slot=toggle-group-item]:not(:last-child)]:rounded-r-none'
		},
		{
			variant: 'default',
			orientation: 'vertical',
			className:
				'[&>[data-slot=toggle-group-item]:not(:first-child)]:rounded-t-none [&>[data-slot=toggle-group-item]:not(:first-child)]:border-t-0 [&>[data-slot=toggle-group-item]:not(:last-child)]:rounded-b-none'
		},
		{
			variant: 'spaced',
			orientation: 'horizontal',
			className: 'gap-2'
		},
		{
			variant: 'spaced',
			orientation: 'vertical',
			className: 'gap-1'
		}
	],
	defaultVariants: {
		variant: 'default',
		orientation: 'horizontal'
	}
})

const toggleGroupItemVariants = cva(
	"relative inline-flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-2 text-sm leading-[18px] font-medium whitespace-nowrap text-foreground select-none outline-none transition-[background-color,border-color,color,box-shadow] hover:bg-accent focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40 data-[pressed]:bg-accent aria-[pressed=true]:bg-accent [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			fill: {
				true: 'flex-1',
				false: ''
			},
			indicator: {
				true: 'z-10 data-[pressed]:bg-transparent aria-[pressed=true]:bg-transparent',
				false: ''
			}
		},
		defaultVariants: {
			fill: false,
			indicator: false
		}
	}
)

type ToggleGroupVariant = NonNullable<VariantProps<typeof toggleGroupVariants>['variant']>

type ToggleGroupContextValue = {
	indicator?: boolean
	variant: ToggleGroupVariant
}

const ToggleGroupContext = React.createContext<ToggleGroupContextValue>({
	variant: 'default'
})

type ToggleGroupProps<Value extends string = string> = ToggleGroupPrimitive.Props<Value> &
	VariantProps<typeof toggleGroupVariants> & {
		/**
		 * Preserves the legacy component's measured, animated selected surface.
		 * Intended for single-select horizontal groups.
		 */
		indicator?: boolean
	}

function ToggleGroup<Value extends string = string>({
	className,
	children,
	orientation = 'horizontal',
	variant = 'default',
	value,
	indicator = false,
	...props
}: ToggleGroupProps<Value>) {
	const activeValue = value?.length === 1 ? value[0] : undefined
	const showIndicator = indicator && orientation === 'horizontal'
	const { containerRef, rect } = useActiveRect(
		showIndicator ? activeValue : undefined,
		'[data-pressed]'
	)

	return (
		<ToggleGroupPrimitive
			ref={containerRef}
			data-slot='toggle-group'
			data-variant={variant}
			data-orientation={orientation}
			orientation={orientation}
			value={value}
			className={cn('relative', toggleGroupVariants({ variant, orientation }), className)}
			{...props}>
			<ToggleGroupContext.Provider
				value={{ indicator: showIndicator, variant: variant ?? 'default' }}>
				{children}
			</ToggleGroupContext.Provider>
			{showIndicator && rect && (
				<motion.span
					aria-hidden='true'
					className='pointer-events-none absolute inset-y-0 left-0 rounded-lg border border-border bg-accent'
					initial={false}
					animate={{ x: rect.left, width: rect.width }}
					transition={springs.timed}
				/>
			)}
		</ToggleGroupPrimitive>
	)
}

type ToggleGroupItemProps<Value extends string = string> = Toggle.Props<Value> &
	VariantProps<typeof toggleGroupItemVariants>

function ToggleGroupItem<Value extends string = string>({
	className,
	fill,
	indicator,
	...props
}: ToggleGroupItemProps<Value>) {
	const context = React.use(ToggleGroupContext)
	const isFill = fill ?? context.variant === 'fill'
	const hasIndicator = indicator ?? context.indicator

	return (
		<Toggle
			data-slot='toggle-group-item'
			className={cn(
				toggleGroupItemVariants({ fill: isFill, indicator: hasIndicator }),
				className
			)}
			{...props}
		/>
	)
}

export { ToggleGroup, ToggleGroupItem, toggleGroupItemVariants, toggleGroupVariants }
export type { ToggleGroupItemProps, ToggleGroupProps }
