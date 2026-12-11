/**
 * Redesigned Button (Figma UI Refresh) — the single shared Button primitive,
 * consumed everywhere as `@serplens/ui/button`.
 *
 * App-specific variants (`nav`, `chrome`) and sizes (`icon-md`, `2xs`) extend
 * the shadcn base so new screens can adopt incrementally without losing parity.
 *
 * Icons: each size sets a default svg size guarded by `:not([class*='size-'])`
 * (shadcn's pattern), so a leading/trailing lucide icon is sized automatically
 * to match our type scale (size-3.5/14px next to the 13px text sizes, size-3/12px
 * on the 12px xs/2xs sizes), while any explicit `size-*` a consumer puts on the
 * icon still wins without a specificity fight.
 */
import { type VariantProps, cva } from 'class-variance-authority'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cn } from '../lib/cn'
import { Spinner } from './spinner'

const buttonVariants = cva(
	'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-transparent text-sm font-medium leading-[18px] select-none cursor-pointer transition-[color,box-shadow,transform] duration-(--duration-quick) ease-in-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 active:not-aria-[haspopup]:scale-97 aria-busy:[&>[data-icon=inline-start]]:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default: 'bg-primary text-primary-foreground hover:bg-primary/90',
				secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
				destructive:
					'bg-custom-destructive-10-dark-destructive-20 text-destructive hover:bg-custom-destructive-20-dark-destructive-40 focus-visible:ring-destructive/20',
				outline: 'border-input bg-light text-foreground hover:bg-muted',
				picker:
					'w-full justify-start border-input bg-light text-foreground font-normal hover:bg-muted',
				ghost: 'text-foreground hover:bg-muted',
				/* ghost at icon weight — secondary actions that sit beside content
				   rather than competing with it (message action rows) */
				'ghost-muted': 'text-muted-foreground-icon hover:bg-muted hover:text-foreground',
				link: 'text-foreground underline-offset-4 hover:underline',
				'link-inherit': 'text-inherit underline underline-offset-4 hover:no-underline',
				nav: 'text-muted-foreground hover:bg-sidebar-accent',
				chrome:
					'rounded-md text-muted-foreground-icon hover:bg-muted-overlay hover:text-foreground',
				calendar:
					'group/calendar-day relative isolate z-10 flex-col gap-1 rounded-(--cell-radius) border-0 leading-[18px] font-normal text-card-foreground hover:bg-accent group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 group-data-[size=lg]/calendar:gap-1 group-data-[size=lg]/calendar:rounded-md group-data-[size=lg]/calendar:leading-none data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:rounded-r-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-end=true]:hover:bg-primary data-[range-end=true]:hover:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-accent data-[range-middle=true]:text-foreground data-[range-middle=true]:hover:bg-accent data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:rounded-l-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[range-start=true]:hover:bg-primary data-[range-start=true]:hover:text-primary-foreground data-[selected-single=true]:rounded-(--cell-radius) data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:shadow-ring-xs data-[selected-single=true]:hover:bg-primary data-[selected-single=true]:hover:text-primary-foreground aria-disabled:text-muted-foreground'
			},
			size: {
				default:
					"h-8 px-2.5 py-2 has-data-[icon=inline-start]:ps-2 has-data-[icon=inline-end]:pe-2 [&_svg:not([class*='size-'])]:size-3.5",
				sm: "h-7 px-2.5 has-data-[icon=inline-start]:ps-2 has-data-[icon=inline-end]:pe-2 [&_svg:not([class*='size-'])]:size-3.5",
				xs: "h-6 px-2 text-xs has-data-[icon=inline-start]:ps-1.5 has-data-[icon=inline-end]:pe-1.5 [&_svg:not([class*='size-'])]:size-3",
				lg: "h-9 px-2.5 has-data-[icon=inline-start]:ps-2 has-data-[icon=inline-end]:pe-2 [&_svg:not([class*='size-'])]:size-3.5",
				icon: "size-8 [&_svg:not([class*='size-'])]:size-3.5",
				'icon-2xs': "size-4 rounded-sm p-0 [&_svg:not([class*='size-'])]:size-3",
				'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
				'icon-sm': "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
				'icon-lg': "size-9 [&_svg:not([class*='size-'])]:size-3.5",
				'icon-md': "p-2.5 [&_svg:not([class*='size-'])]:size-3.5",
				'2xs': "p-0.5 text-xs [&_svg:not([class*='size-'])]:size-3",
				'inline-xs':
					"inline-block p-0 text-xs leading-4 [&_svg:not([class*='size-'])]:size-3",
				/* An action inside running text: the text's own size and weight, wrapping with it. */
				inline:
					"inline p-0 text-left text-[length:inherit] leading-[inherit] font-normal whitespace-normal [&_svg:not([class*='size-'])]:size-3.5",
				calendar:
					"size-(--cell-size) min-w-(--cell-size) p-0 [&_svg:not([class*='size-'])]:size-3.5 [&>span[data-slot=calendar-day-extra]]:text-xs [&>span[data-slot=calendar-day-extra]]:leading-none [&>span[data-slot=calendar-day-extra]]:opacity-70"
			},
			radius: {
				default: '',
				full: 'rounded-full'
			},
			/*
			 * Capsule shape for the AI panel's conversational layer (send button,
			 * suggestion pills, live-follow pill): full rounding marks a control as
			 * part of the agent conversation, distinct from structural chrome.
			 */
			shape: {
				default: '',
				pill: 'rounded-full'
			}
		},
		defaultVariants: {
			variant: 'default',
			size: 'default',
			radius: 'default',
			shape: 'default'
		}
	}
)

export type ButtonProps = ButtonPrimitive.Props &
	VariantProps<typeof buttonVariants> & {
		loading?: boolean
	}

function Button({
	className,
	variant = 'default',
	size = 'default',
	radius = 'default',
	shape = 'default',
	loading,
	disabled,
	children,
	...props
}: ButtonProps) {
	const hasLoadingState = loading !== undefined
	const isLoading = loading === true
	/* With a label, the spinner sits in a grid column easing 0fr→1fr so the
	   label slides over instead of jumping (the negative end-margin cancels the
	   flex gap while collapsed). Icon-only buttons have no label to slide and a
	   fixed square size, so they take the spinner bare. Buttons that never opt in
	   to loading omit the slot so alternate layouts do not inherit a hidden item. */
	const spinnerSize =
		size === 'xs' || size === '2xs' || size === 'inline-xs' || size === 'icon-2xs'
			? '3'
			: undefined
	const spinnerSlot = !hasLoadingState ? null : children == null ? (
		isLoading && <Spinner size={spinnerSize} />
	) : (
		<span
			aria-hidden
			className={cn(
				'grid shrink-0 grid-cols-[0fr] transition-[grid-template-columns,margin,opacity] duration-(--duration-quick) ease-out',
				isLoading ? 'grid-cols-[1fr]' : '-me-1.5 opacity-0'
			)}>
			<span className='flex min-w-0 overflow-hidden'>
				{isLoading && <Spinner size={spinnerSize} data-icon='inline-start' />}
			</span>
		</span>
	)

	return (
		<ButtonPrimitive
			data-slot='button'
			disabled={disabled || isLoading}
			aria-busy={isLoading || undefined}
			className={cn(
				buttonVariants({ variant, size, radius, shape }),
				isLoading && 'opacity-50',
				// The spinner stands in for a leading icon rather than sitting beside it.
				isLoading && children != null && '[&>[data-icon=inline-start]]:hidden',
				className
			)}
			{...props}>
			{spinnerSlot}
			{children}
		</ButtonPrimitive>
	)
}

export { Button, buttonVariants }
