import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { Select as SelectPrimitive } from '@base-ui/react/select'
import { cn } from '../lib/cn'

const selectTriggerVariants = cva(
	"flex items-center justify-between gap-1.5 rounded-lg shadow-ring-input bg-field-control text-sm leading-[18px] whitespace-nowrap transition-[color,box-shadow] outline-none select-none disabled:pointer-events-none disabled:opacity-50 data-placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:border aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			size: {
				default: 'h-8 py-2 pr-2 pl-2.5',
				sm: 'h-7 py-2 pr-2 pl-2.5'
			},
			visualState: {
				default: 'text-muted-foreground',
				focus: 'border-ring border text-muted-foreground ring-[3px] ring-ring/50',
				filled: 'text-foreground',
				'filled-focus': 'border-ring border text-foreground ring-[3px] ring-ring/50',
				disabled: 'text-muted-foreground opacity-50',
				invalid:
					'border-destructive border text-muted-foreground ring-[3px] ring-destructive/20 dark:ring-destructive/40'
			}
		},
		defaultVariants: {
			size: 'default',
			visualState: 'default'
		}
	}
)

const selectContentVariants = cva(
	'relative isolate z-[100] max-h-(--available-height) origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg text-popover-foreground shadow-ring-md duration-(--duration-quick) data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
	{
		variants: {
			appearance: {
				solid: 'bg-popover',
				translucent: 'bg-popover/70 backdrop-blur-2xl'
			},
			colorScheme: {
				default: '',
				inverted: 'dark'
			},
			/* `content` lets option labels set the width, never narrower than the trigger. */
			width: {
				default: 'w-(--anchor-width) min-w-36',
				content: 'w-auto min-w-(--anchor-width)'
			}
		},
		defaultVariants: {
			appearance: 'solid',
			colorScheme: 'default',
			width: 'default'
		}
	}
)

const selectItemVariants = cva(
	"relative flex w-full cursor-pointer items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm leading-[18px] text-popover-foreground outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			variant: {
				default: '',
				checkbox: ''
			},
			hoverVariant: {
				solid:
					'hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground',
				translucent:
					'hover:bg-foreground/10 hover:text-accent-foreground focus:bg-foreground/10 focus:text-accent-foreground data-[highlighted]:bg-foreground/10 data-[highlighted]:text-accent-foreground'
			},
			visualState: {
				default: '',
				hover: 'bg-accent text-accent-foreground',
				'hover-translucent': 'bg-foreground/10 text-accent-foreground'
			}
		},
		defaultVariants: {
			variant: 'default',
			hoverVariant: 'solid',
			visualState: 'default'
		}
	}
)

const selectLabelClassName =
	'flex h-6 w-full items-center gap-2 rounded-xs px-1.5 py-1 text-xs leading-4 font-normal text-muted-foreground'

const selectSeparatorClassName = 'pointer-events-none -mx-1 my-1 h-px bg-border'

type SelectTriggerProps = SelectPrimitive.Trigger.Props &
	VariantProps<typeof selectTriggerVariants> & {
		icon?: React.ReactNode
	}

type SelectContentProps = SelectPrimitive.Popup.Props &
	Pick<
		SelectPrimitive.Positioner.Props,
		'align' | 'alignOffset' | 'side' | 'sideOffset' | 'alignItemWithTrigger'
	> &
	VariantProps<typeof selectContentVariants> & {
		showScrollButtons?: boolean
	}

type SelectItemProps = SelectPrimitive.Item.Props &
	VariantProps<typeof selectItemVariants> & {
		icon?: React.ReactNode
		showCheckIcon?: boolean
	}

type SelectTriggerVisualState = NonNullable<
	VariantProps<typeof selectTriggerVariants>['visualState']
>
type SelectSize = NonNullable<VariantProps<typeof selectTriggerVariants>['size']>
type SelectContentAppearance = NonNullable<
	VariantProps<typeof selectContentVariants>['appearance']
>
type SelectContentColorScheme = NonNullable<
	VariantProps<typeof selectContentVariants>['colorScheme']
>
type SelectItemVisualState = NonNullable<
	VariantProps<typeof selectItemVariants>['visualState']
>
type SelectItemHoverVariant = NonNullable<
	VariantProps<typeof selectItemVariants>['hoverVariant']
>
type SelectItemVariant = NonNullable<VariantProps<typeof selectItemVariants>['variant']>

const Select = SelectPrimitive.Root

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
	return (
		<SelectPrimitive.Group
			data-slot='select-group'
			className={cn('scroll-my-1', className)}
			{...props}
		/>
	)
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
	return (
		<SelectPrimitive.Value
			data-slot='select-value'
			className={cn(
				'flex min-w-0 flex-1 truncate text-left text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function SelectTrigger({
	className,
	size = 'default',
	visualState = 'default',
	icon,
	children,
	...props
}: SelectTriggerProps) {
	return (
		<SelectPrimitive.Trigger
			data-slot='select-trigger'
			data-size={size}
			data-visual-state={visualState}
			className={cn(selectTriggerVariants({ size, visualState }), className)}
			{...props}>
			{icon ? (
				<span
					data-slot='select-trigger-icon'
					className='flex size-3.5 shrink-0 items-center justify-center text-inherit'>
					{icon}
				</span>
			) : null}
			{children}
			<SelectPrimitive.Icon
				render={<ChevronDownIcon aria-hidden className='size-3.5 opacity-50' />}
			/>
		</SelectPrimitive.Trigger>
	)
}

function SelectContent({
	className,
	children,
	side = 'bottom',
	sideOffset = 4,
	align = 'center',
	alignOffset = 0,
	alignItemWithTrigger = false,
	appearance = 'solid',
	colorScheme = 'default',
	width = 'default',
	showScrollButtons = true,
	...props
}: SelectContentProps) {
	return (
		<SelectPrimitive.Portal>
			<SelectPrimitive.Positioner
				side={side}
				sideOffset={sideOffset}
				align={align}
				alignOffset={alignOffset}
				alignItemWithTrigger={alignItemWithTrigger}
				className='isolate z-[100]'>
				<SelectPrimitive.Popup
					data-slot='select-content'
					data-overlay='true'
					data-align-trigger={alignItemWithTrigger}
					data-appearance={appearance}
					data-color-scheme={colorScheme}
					className={cn(
						selectContentVariants({ appearance, colorScheme, width }),
						className
					)}
					{...props}>
					{showScrollButtons ? <SelectScrollUpButton /> : null}
					<SelectPrimitive.List className='p-1'>{children}</SelectPrimitive.List>
					{showScrollButtons ? <SelectScrollDownButton /> : null}
				</SelectPrimitive.Popup>
			</SelectPrimitive.Positioner>
		</SelectPrimitive.Portal>
	)
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
	return (
		<SelectPrimitive.GroupLabel
			data-slot='select-label'
			className={cn(selectLabelClassName, className)}
			{...props}
		/>
	)
}

function SelectItem({
	className,
	children,
	icon,
	variant = 'default',
	hoverVariant = 'solid',
	visualState = 'default',
	showCheckIcon = true,
	...props
}: SelectItemProps) {
	return (
		<SelectPrimitive.Item
			data-slot='select-item'
			data-variant={variant}
			data-visual-state={visualState}
			className={cn(
				selectItemVariants({ variant, hoverVariant, visualState }),
				className
			)}
			{...props}>
			{icon ? (
				<span
					data-slot='select-item-icon'
					className='flex size-3.5 shrink-0 items-center justify-center text-inherit'>
					{icon}
				</span>
			) : null}
			<SelectPrimitive.ItemText className='flex min-w-0 flex-1 items-center gap-1.5 truncate whitespace-nowrap'>
				{children}
			</SelectPrimitive.ItemText>
			{showCheckIcon ? (
				<SelectPrimitive.ItemIndicator
					render={
						<span className='pointer-events-none absolute right-2 flex size-3.5 items-center justify-center text-inherit' />
					}>
					<CheckIcon aria-hidden className='size-3.5' />
				</SelectPrimitive.ItemIndicator>
			) : null}
		</SelectPrimitive.Item>
	)
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
	return (
		<SelectPrimitive.Separator
			data-slot='select-separator'
			className={cn(selectSeparatorClassName, className)}
			{...props}
		/>
	)
}

function SelectScrollUpButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
	return (
		<SelectPrimitive.ScrollUpArrow
			data-slot='select-scroll-up-button'
			className={cn(
				"top-0 z-10 flex w-full cursor-default items-center justify-center bg-inherit py-1 text-popover-foreground [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}>
			<ChevronUpIcon aria-hidden />
		</SelectPrimitive.ScrollUpArrow>
	)
}

function SelectScrollDownButton({
	className,
	...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
	return (
		<SelectPrimitive.ScrollDownArrow
			data-slot='select-scroll-down-button'
			className={cn(
				"bottom-0 z-10 flex w-full cursor-default items-center justify-center bg-inherit py-1 text-popover-foreground [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}>
			<ChevronDownIcon aria-hidden />
		</SelectPrimitive.ScrollDownArrow>
	)
}

export {
	Select,
	SelectContent,
	selectContentVariants,
	SelectGroup,
	SelectItem,
	selectItemVariants,
	SelectLabel,
	selectLabelClassName,
	SelectScrollDownButton,
	SelectScrollUpButton,
	SelectSeparator,
	selectSeparatorClassName,
	SelectTrigger,
	selectTriggerVariants,
	SelectValue
}

export type {
	SelectContentAppearance,
	SelectContentColorScheme,
	SelectContentProps,
	SelectItemHoverVariant,
	SelectItemProps,
	SelectItemVariant,
	SelectItemVisualState,
	SelectSize,
	SelectTriggerProps,
	SelectTriggerVisualState
}
