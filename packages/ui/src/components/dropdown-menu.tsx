import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import { Menu as MenuPrimitive } from '@base-ui/react/menu'
import { cn } from '../lib/cn'

type DropdownMenuAppearance = 'solid' | 'translucent'

const dropdownMenuContentVariants = cva(
	[
		/* Items set the width: pinning to the anchor wrapped every label in a menu
		   opened from an icon button. No anchor floor, so a caller's `w-*` still wins. */
		'relative isolate z-[100] max-h-(--available-height) w-max max-w-(--available-width) min-w-32 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg p-1 text-popover-foreground duration-(--duration-quick) outline-none',
		'data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
		'data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95'
	],
	{
		variants: {
			size: {
				sm: 'text-xs',
				default: 'text-sm'
			},
			variant: {
				solid: 'bg-popover shadow-ring-md',
				translucent: 'bg-popover/70 shadow-ring-md backdrop-blur-2xl'
			}
		},
		defaultVariants: {
			size: 'default',
			variant: 'solid'
		}
	}
)

const dropdownMenuItemVariants = cva(
	[
		/* Height comes from padding alone, as it does in shadcn. Content-conditional
		   min-heights made a row's height depend on what was inside it, so an item
		   grew the moment it gained a check icon and sat taller than its neighbours. */
		'group/dropdown-menu-item relative flex w-full cursor-default items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-1 text-sm leading-[18px] outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-7',
		'has-data-[slot=dropdown-menu-item-subtitle]:items-start',
		'has-data-[slot=dropdown-menu-item-subtitle]:not-has-[>svg:last-child]:pr-8',
		"[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [&_svg:not([class*=text-])]:text-muted-foreground-icon"
	],
	{
		variants: {
			variant: {
				default:
					'text-popover-foreground focus:bg-accent focus:text-accent-foreground in-data-[variant=translucent]:focus:bg-custom-foreground-10',
				destructive:
					'text-destructive focus:bg-destructive/10 focus:text-destructive dark:focus:bg-destructive/20 [&_svg:not([class*=text-])]:text-destructive'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

type DropdownMenuContentVariants = VariantProps<typeof dropdownMenuContentVariants>
type DropdownMenuItemVariants = VariantProps<typeof dropdownMenuItemVariants>

function DropdownMenu({ ...props }: MenuPrimitive.Root.Props) {
	return <MenuPrimitive.Root data-slot='dropdown-menu' {...props} />
}

function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
	return <MenuPrimitive.Portal data-slot='dropdown-menu-portal' {...props} />
}

function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
	return <MenuPrimitive.Trigger data-slot='dropdown-menu-trigger' {...props} />
}

function DropdownMenuContent({
	className,
	sideOffset = 4,
	size = 'default',
	variant = 'solid',
	align = 'start',
	alignOffset = 0,
	side = 'bottom',
	anchor,
	collisionAvoidance,
	collisionBoundary,
	collisionPadding,
	portalContainer,
	...props
}: MenuPrimitive.Popup.Props &
	Pick<
		MenuPrimitive.Positioner.Props,
		| 'align'
		| 'alignOffset'
		| 'side'
		| 'sideOffset'
		| 'anchor'
		| 'collisionAvoidance'
		| 'collisionBoundary'
		| 'collisionPadding'
	> & {
		size?: DropdownMenuContentVariants['size']
		variant?: DropdownMenuAppearance
		portalContainer?: MenuPrimitive.Portal.Props['container']
	}) {
	return (
		<MenuPrimitive.Portal container={portalContainer}>
			<MenuPrimitive.Positioner
				className='isolate z-[100] outline-none'
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				anchor={anchor}
				collisionAvoidance={collisionAvoidance}
				collisionBoundary={collisionBoundary}
				collisionPadding={collisionPadding}>
				<MenuPrimitive.Popup
					data-slot='dropdown-menu-content'
					data-overlay='true'
					data-size={size}
					data-variant={variant}
					className={cn(
						dropdownMenuContentVariants({
							size,
							variant
						}),
						className
					)}
					{...props}
				/>
			</MenuPrimitive.Positioner>
		</MenuPrimitive.Portal>
	)
}

function DropdownMenuGroup({ className, ...props }: MenuPrimitive.Group.Props) {
	return (
		<MenuPrimitive.Group
			data-slot='dropdown-menu-group'
			// The content already insets by p-1; a second one pushed items 8px in while
			// separators stayed at 4px, so every separator overhung its items.
			className={cn('flex w-full flex-col items-start', className)}
			{...props}
		/>
	)
}

function DropdownMenuLabel({
	className,
	inset,
	...props
}: React.ComponentProps<'div'> & {
	inset?: boolean
}) {
	return (
		<div
			data-slot='dropdown-menu-label'
			data-inset={inset}
			className={cn(
				'flex w-full items-center px-1.5 py-1 text-xs leading-4 font-medium text-muted-foreground data-inset:pl-7',
				className
			)}
			{...props}
		/>
	)
}

function DropdownMenuItem({
	className,
	inset,
	variant = 'default',
	checked,
	children,
	...props
}: MenuPrimitive.Item.Props & {
	inset?: boolean
	variant?: NonNullable<DropdownMenuItemVariants['variant']>
	checked?: boolean
}) {
	return (
		<MenuPrimitive.Item
			data-slot='dropdown-menu-item'
			data-inset={inset}
			data-variant={variant}
			data-checked={checked ? 'true' : undefined}
			className={cn(dropdownMenuItemVariants({ variant }), checked && 'pr-8', className)}
			{...props}>
			{children}
			{checked ? (
				<CheckIcon
					data-slot='dropdown-menu-item-check'
					className='absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-current'
				/>
			) : null}
		</MenuPrimitive.Item>
	)
}

function DropdownMenuItemContent({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='dropdown-menu-item-content'
			className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', className)}
			{...props}
		/>
	)
}

function DropdownMenuItemTitle({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='dropdown-menu-item-title'
			className={cn('truncate text-sm leading-[18px]', className)}
			{...props}
		/>
	)
}

function DropdownMenuItemSubtitle({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='dropdown-menu-item-subtitle'
			className={cn('text-xs leading-4 text-muted-foreground', className)}
			{...props}
		/>
	)
}

function DropdownMenuCheckboxItem({
	className,
	children,
	checked,
	inset,
	...props
}: MenuPrimitive.CheckboxItem.Props & {
	inset?: boolean
}) {
	return (
		<MenuPrimitive.CheckboxItem
			data-slot='dropdown-menu-checkbox-item'
			data-inset={inset}
			className={cn(dropdownMenuItemVariants({ variant: 'default' }), 'pr-8', className)}
			checked={checked}
			{...props}>
			<span
				className='pointer-events-none absolute top-1/2 right-2 flex size-3.5 -translate-y-1/2 items-center justify-center'
				data-slot='dropdown-menu-checkbox-item-indicator'>
				<MenuPrimitive.CheckboxItemIndicator>
					<CheckIcon className='size-3.5' />
				</MenuPrimitive.CheckboxItemIndicator>
			</span>
			{children}
		</MenuPrimitive.CheckboxItem>
	)
}

function DropdownMenuRadioGroup({ className, ...props }: MenuPrimitive.RadioGroup.Props) {
	return (
		<MenuPrimitive.RadioGroup
			data-slot='dropdown-menu-radio-group'
			className={cn('w-full', className)}
			{...props}
		/>
	)
}

function DropdownMenuRadioItem({
	className,
	children,
	inset,
	...props
}: MenuPrimitive.RadioItem.Props & {
	inset?: boolean
}) {
	return (
		<MenuPrimitive.RadioItem
			data-slot='dropdown-menu-radio-item'
			data-inset={inset}
			className={cn(dropdownMenuItemVariants({ variant: 'default' }), 'pr-8', className)}
			{...props}>
			<span
				className='pointer-events-none absolute top-1/2 right-2 flex size-3.5 -translate-y-1/2 items-center justify-center'
				data-slot='dropdown-menu-radio-item-indicator'>
				<MenuPrimitive.RadioItemIndicator>
					<CheckIcon className='size-3.5' />
				</MenuPrimitive.RadioItemIndicator>
			</span>
			{children}
		</MenuPrimitive.RadioItem>
	)
}

function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
	return (
		<MenuPrimitive.Separator
			data-slot='dropdown-menu-separator'
			className={cn('-mx-1 my-1 h-px bg-border', className)}
			{...props}
		/>
	)
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='dropdown-menu-shortcut'
			className={cn(
				'ml-auto shrink-0 text-xs leading-4 text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground',
				className
			)}
			{...props}
		/>
	)
}

function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
	return <MenuPrimitive.SubmenuRoot data-slot='dropdown-menu-sub' {...props} />
}

function DropdownMenuSubTrigger({
	className,
	inset,
	children,
	...props
}: MenuPrimitive.SubmenuTrigger.Props & {
	inset?: boolean
}) {
	return (
		<MenuPrimitive.SubmenuTrigger
			data-slot='dropdown-menu-sub-trigger'
			data-inset={inset}
			className={cn(
				dropdownMenuItemVariants({ variant: 'default' }),
				'data-open:bg-accent data-open:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground',
				className
			)}
			{...props}>
			{children}
			<ChevronRightIcon className='ml-auto size-3.5' />
		</MenuPrimitive.SubmenuTrigger>
	)
}

function DropdownMenuSubContent({
	className,
	align = 'start',
	alignOffset = -3,
	side = 'right',
	sideOffset = 0,
	variant = 'solid',
	...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
	return (
		<DropdownMenuContent
			data-slot='dropdown-menu-sub-content'
			className={cn('w-auto min-w-24', className)}
			align={align}
			alignOffset={alignOffset}
			side={side}
			sideOffset={sideOffset}
			variant={variant}
			{...props}
		/>
	)
}

export {
	DropdownMenu,
	DropdownMenuPortal,
	DropdownMenuTrigger,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuItem,
	DropdownMenuItemContent,
	DropdownMenuItemTitle,
	DropdownMenuItemSubtitle,
	DropdownMenuCheckboxItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuSub,
	DropdownMenuSubTrigger,
	DropdownMenuSubContent
}
