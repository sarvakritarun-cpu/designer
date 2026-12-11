'use client'

/**
 * Redesigned Tabs (Figma UI Refresh).
 *
 * Separate from `src/components/ui/tabs.tsx` because the refresh removes the
 * bordered/shadowed list shell and changes active/default trigger treatment.
 * The custom `TabsIndicator` remains available for incremental adoption of
 * the legacy sliding-pill behavior.
 *
 * The `edge-line` variant draws its own sliding underline: the list renders an
 * `edge-line` `TabsIndicator`, so a call site declares only its tabs.
 * `page-line` is the same underline for a page's section tabs: a full-width soft
 * rule, each underline exactly as wide as its label.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cn } from '../lib/cn'

function Tabs({
	className,
	orientation = 'horizontal',
	...props
}: TabsPrimitive.Root.Props) {
	return (
		<TabsPrimitive.Root
			data-slot='tabs'
			data-orientation={orientation}
			orientation={orientation}
			className={cn('group/tabs flex gap-2 data-horizontal:flex-col', className)}
			{...props}
		/>
	)
}

const tabsListVariants = cva('inline-flex w-fit items-center', {
	variants: {
		variant: {
			default:
				'h-8 rounded-lg bg-muted p-[3px] group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col group-data-vertical/tabs:items-stretch',
			line: 'gap-1 rounded-none bg-transparent p-[3px]',
			'edge-line': 'h-full gap-1 rounded-none bg-transparent p-0',
			'page-line':
				'w-full gap-6 rounded-none border-b border-border-soft bg-transparent p-0 [--tabs-edge-indicator-bottom:-1px]'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
})

const tabsTriggerVariants = cva(
	"relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-1.5 py-0.5 text-sm leading-[18px] font-medium outline-none transition-[background-color,border-color,color,box-shadow,opacity] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			variant: {
				default:
					'rounded-md border border-transparent text-muted-foreground hover:text-foreground hover:[&_svg]:text-muted-foreground data-active:bg-background data-active:text-foreground data-active:shadow-sm data-active:[&_svg]:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 group-has-data-[slot=tabs-indicator]/tabs-list:data-active:!border-transparent group-has-data-[slot=tabs-indicator]/tabs-list:data-active:!bg-transparent group-has-data-[slot=tabs-indicator]/tabs-list:data-active:!shadow-none dark:group-has-data-[slot=tabs-indicator]/tabs-list:data-active:!border-transparent dark:group-has-data-[slot=tabs-indicator]/tabs-list:data-active:!bg-transparent group-data-vertical/tabs:w-full',
				line: 'border-b-2 border-transparent text-muted-foreground hover:text-foreground hover:[&_svg]:text-muted-foreground data-active:border-foreground data-active:text-foreground data-active:[&_svg]:text-foreground',
				'edge-line':
					'h-full px-1.5 text-muted-foreground hover:text-foreground data-active:text-foreground',
				'page-line':
					'px-0 py-2 text-muted-foreground hover:text-foreground data-active:text-foreground'
			},
			size: {
				default: '',
				sm: ''
			}
		},
		compoundVariants: [{ variant: 'edge-line', size: 'sm', class: 'px-2' }],
		defaultVariants: {
			size: 'default',
			variant: 'default'
		}
	}
)

type TabsListVariant = NonNullable<VariantProps<typeof tabsListVariants>['variant']>
type TabsSize = NonNullable<VariantProps<typeof tabsTriggerVariants>['size']>

const TabsListSizeContext = React.createContext<TabsSize>('default')
const TabsListVariantContext = React.createContext<TabsListVariant>('default')

type TabsListProps = TabsPrimitive.List.Props &
	VariantProps<typeof tabsListVariants> & {
		/** Drops the `edge-line` underline over the 1px border the list sits on. */
		overlapBorder?: boolean
		size?: TabsSize
	}

function TabsList({
	children,
	className,
	overlapBorder = false,
	size = 'default',
	variant = 'default',
	...props
}: TabsListProps) {
	return (
		<TabsListSizeContext value={size}>
			<TabsListVariantContext value={variant ?? 'default'}>
				<TabsPrimitive.List
					data-slot='tabs-list'
					data-variant={variant}
					className={cn(
						'group/tabs-list relative z-0 text-muted-foreground',
						tabsListVariants({ variant }),
						overlapBorder && '[--tabs-edge-indicator-bottom:-1px]',
						className
					)}
					{...props}>
					{children}
					{variant === 'edge-line' || variant === 'page-line' ? (
						<TabsIndicator variant='edge-line' />
					) : null}
				</TabsPrimitive.List>
			</TabsListVariantContext>
		</TabsListSizeContext>
	)
}

function TabsTrigger({
	className,
	size,
	variant,
	...props
}: TabsPrimitive.Tab.Props & VariantProps<typeof tabsTriggerVariants>) {
	const contextSize = React.use(TabsListSizeContext)
	const contextVariant = React.use(TabsListVariantContext)

	return (
		<TabsPrimitive.Tab
			data-slot='tabs-trigger'
			className={cn(
				tabsTriggerVariants({
					size: size ?? contextSize,
					variant: variant ?? contextVariant
				}),
				className
			)}
			{...props}
		/>
	)
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
	return (
		<TabsPrimitive.Panel
			data-slot='tabs-content'
			className={cn('flex-1 text-sm outline-none', className)}
			{...props}
		/>
	)
}

// Base UI measures `--active-tab-*` against the list, not the viewport, which is
// what keeps the underline right inside a scrolled panel.
const tabsIndicatorVariants = cva(
	'pointer-events-none absolute left-[var(--active-tab-left)] w-[var(--active-tab-width)] ease-in-out-strong duration-(--duration-fast) motion-reduce:transition-none',
	{
		variants: {
			variant: {
				default:
					'top-[var(--active-tab-top)] z-0 h-[var(--active-tab-height)] rounded-md border border-transparent bg-background shadow-sm transition-[top,left,width,height,background-color,border-color,box-shadow] dark:border-input dark:bg-input/30',
				'edge-line':
					'bottom-[var(--tabs-edge-indicator-bottom,0px)] h-0.5 bg-foreground transition-[left,width]'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

function TabsIndicator({
	className,
	variant,
	...props
}: TabsPrimitive.Indicator.Props & VariantProps<typeof tabsIndicatorVariants>) {
	return (
		<TabsPrimitive.Indicator
			data-slot='tabs-indicator'
			className={(state) => {
				return cn(
					tabsIndicatorVariants({ variant }),
					typeof className === 'function' ? className(state) : className
				)
			}}
			{...props}
		/>
	)
}

function TabsBadge({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='tabs-badge'
			className={cn(
				'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-xs leading-4 font-medium text-primary-foreground',
				className
			)}
			{...props}
		/>
	)
}

export {
	Tabs,
	TabsBadge,
	TabsContent,
	TabsIndicator,
	TabsList,
	TabsTrigger,
	tabsIndicatorVariants,
	tabsListVariants,
	tabsTriggerVariants
}
export type { TabsListProps, TabsListVariant }
