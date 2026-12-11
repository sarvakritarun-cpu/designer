import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CheckIcon, ChevronRightIcon } from 'lucide-react'
import { ContextMenu as ContextMenuPrimitive } from '@base-ui/react/context-menu'
import { cn } from '../lib/cn'

type ContextMenuAppearance = 'solid' | 'translucent'

const contextMenuContentVariants = cva(
	[
		'relative isolate z-[100] max-h-(--available-height) w-auto min-w-48 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg p-1 text-popover-foreground duration-(--duration-quick) outline-none',
		'data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
		'data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95'
	],
	{
		variants: {
			size: { sm: 'text-xs', default: 'text-sm' },
			variant: {
				solid: 'bg-popover shadow-ring-md',
				translucent: 'bg-popover/70 shadow-ring-md backdrop-blur-2xl'
			}
		},
		defaultVariants: { size: 'default', variant: 'solid' }
	}
)

const contextMenuItemVariants = cva(
	[
		'group/context-menu-item relative flex w-full cursor-default items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-1 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-7 in-data-[size=sm]:text-xs',
		"[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [&_svg:not([class*=text-])]:text-muted-foreground-icon"
	],
	{
		variants: {
			variant: {
				default:
					'text-popover-foreground focus:bg-accent focus:text-accent-foreground in-data-[variant=translucent]:focus:bg-custom-foreground-10',
				destructive:
					'text-destructive focus:bg-custom-destructive-10-dark-destructive-20 focus:text-destructive [&_svg:not([class*=text-])]:text-destructive'
			}
		},
		defaultVariants: { variant: 'default' }
	}
)

type ContextMenuContentVariants = VariantProps<typeof contextMenuContentVariants>
type ContextMenuItemVariants = VariantProps<typeof contextMenuItemVariants>
type WithStringClassName<T> = Omit<T, 'className'> & { className?: string }

function ContextMenu(props: ContextMenuPrimitive.Root.Props) {
	return <ContextMenuPrimitive.Root data-slot='context-menu' {...props} />
}

function ContextMenuPortal(props: ContextMenuPrimitive.Portal.Props) {
	return <ContextMenuPrimitive.Portal data-slot='context-menu-portal' {...props} />
}

function ContextMenuTrigger(props: ContextMenuPrimitive.Trigger.Props) {
	return <ContextMenuPrimitive.Trigger data-slot='context-menu-trigger' {...props} />
}

function ContextMenuContent({
	className,
	align = 'start',
	alignOffset = 4,
	side = 'right',
	sideOffset = 0,
	size = 'default',
	variant = 'solid',
	collisionAvoidance,
	collisionBoundary,
	collisionPadding,
	...props
}: WithStringClassName<ContextMenuPrimitive.Popup.Props> &
	Pick<
		ContextMenuPrimitive.Positioner.Props,
		| 'align'
		| 'alignOffset'
		| 'side'
		| 'sideOffset'
		| 'collisionAvoidance'
		| 'collisionBoundary'
		| 'collisionPadding'
	> & {
		size?: ContextMenuContentVariants['size']
		variant?: ContextMenuAppearance
	}) {
	return (
		<ContextMenuPrimitive.Portal>
			<ContextMenuPrimitive.Positioner
				className='isolate z-[100] outline-none'
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionAvoidance={collisionAvoidance}
				collisionBoundary={collisionBoundary}
				collisionPadding={collisionPadding}>
				<ContextMenuPrimitive.Popup
					data-slot='context-menu-content'
					data-overlay='true'
					data-size={size}
					data-variant={variant}
					className={cn(contextMenuContentVariants({ size, variant }), className)}
					{...props}
				/>
			</ContextMenuPrimitive.Positioner>
		</ContextMenuPrimitive.Portal>
	)
}

function ContextMenuGroup({
	className,
	...props
}: WithStringClassName<ContextMenuPrimitive.Group.Props>) {
	return (
		<ContextMenuPrimitive.Group
			data-slot='context-menu-group'
			className={cn('flex w-full flex-col items-start', className)}
			{...props}
		/>
	)
}

function ContextMenuLabel({
	className,
	inset,
	...props
}: React.ComponentProps<'div'> & { inset?: boolean }) {
	return (
		<div
			data-slot='context-menu-label'
			data-inset={inset}
			className={cn(
				'flex w-full items-center px-1.5 py-1 text-xs leading-4 font-medium text-muted-foreground data-inset:pl-7',
				className
			)}
			{...props}
		/>
	)
}

function ContextMenuItem({
	className,
	inset,
	variant = 'default',
	...props
}: WithStringClassName<ContextMenuPrimitive.Item.Props> & {
	inset?: boolean
	variant?: NonNullable<ContextMenuItemVariants['variant']>
}) {
	return (
		<ContextMenuPrimitive.Item
			data-slot='context-menu-item'
			data-inset={inset}
			data-variant={variant}
			className={cn(contextMenuItemVariants({ variant }), className)}
			{...props}
		/>
	)
}

function ContextMenuCheckboxItem({
	className,
	children,
	checked,
	inset,
	...props
}: WithStringClassName<ContextMenuPrimitive.CheckboxItem.Props> & { inset?: boolean }) {
	return (
		<ContextMenuPrimitive.CheckboxItem
			data-slot='context-menu-checkbox-item'
			data-inset={inset}
			className={cn(contextMenuItemVariants({ variant: 'default' }), 'pr-8', className)}
			checked={checked}
			{...props}>
			<span
				className='pointer-events-none absolute top-1/2 right-2 flex size-3.5 -translate-y-1/2 items-center justify-center'
				data-slot='context-menu-checkbox-item-indicator'>
				<ContextMenuPrimitive.CheckboxItemIndicator>
					<CheckIcon className='size-3.5' />
				</ContextMenuPrimitive.CheckboxItemIndicator>
			</span>
			{children}
		</ContextMenuPrimitive.CheckboxItem>
	)
}

function ContextMenuRadioGroup({
	className,
	...props
}: WithStringClassName<ContextMenuPrimitive.RadioGroup.Props>) {
	return (
		<ContextMenuPrimitive.RadioGroup
			data-slot='context-menu-radio-group'
			className={cn('w-full', className)}
			{...props}
		/>
	)
}

function ContextMenuRadioItem({
	className,
	children,
	inset,
	...props
}: WithStringClassName<ContextMenuPrimitive.RadioItem.Props> & { inset?: boolean }) {
	return (
		<ContextMenuPrimitive.RadioItem
			data-slot='context-menu-radio-item'
			data-inset={inset}
			className={cn(contextMenuItemVariants({ variant: 'default' }), 'pr-8', className)}
			{...props}>
			<span
				className='pointer-events-none absolute top-1/2 right-2 flex size-3.5 -translate-y-1/2 items-center justify-center'
				data-slot='context-menu-radio-item-indicator'>
				<ContextMenuPrimitive.RadioItemIndicator>
					<CheckIcon className='size-3.5' />
				</ContextMenuPrimitive.RadioItemIndicator>
			</span>
			{children}
		</ContextMenuPrimitive.RadioItem>
	)
}

function ContextMenuSeparator({
	className,
	...props
}: WithStringClassName<ContextMenuPrimitive.Separator.Props>) {
	return (
		<ContextMenuPrimitive.Separator
			data-slot='context-menu-separator'
			className={cn('-mx-1 my-1 h-px bg-border', className)}
			{...props}
		/>
	)
}

function ContextMenuShortcut({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='context-menu-shortcut'
			className={cn(
				'ml-auto shrink-0 text-xs leading-4 text-muted-foreground group-focus/context-menu-item:text-accent-foreground',
				className
			)}
			{...props}
		/>
	)
}

function ContextMenuSub(props: ContextMenuPrimitive.SubmenuRoot.Props) {
	return <ContextMenuPrimitive.SubmenuRoot data-slot='context-menu-sub' {...props} />
}

function ContextMenuSubTrigger({
	className,
	inset,
	children,
	...props
}: WithStringClassName<ContextMenuPrimitive.SubmenuTrigger.Props> & { inset?: boolean }) {
	return (
		<ContextMenuPrimitive.SubmenuTrigger
			data-slot='context-menu-sub-trigger'
			data-inset={inset}
			className={cn(
				contextMenuItemVariants({ variant: 'default' }),
				'data-open:bg-accent data-open:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground in-data-[variant=translucent]:data-open:bg-custom-foreground-10 in-data-[variant=translucent]:data-popup-open:bg-custom-foreground-10',
				className
			)}
			{...props}>
			{children}
			<ChevronRightIcon className='ml-auto size-3.5' />
		</ContextMenuPrimitive.SubmenuTrigger>
	)
}

function ContextMenuSubContent({
	className,
	align = 'start',
	alignOffset = -3,
	side = 'right',
	sideOffset = 0,
	variant = 'solid',
	...props
}: React.ComponentProps<typeof ContextMenuContent>) {
	return (
		<ContextMenuContent
			data-slot='context-menu-sub-content'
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
	ContextMenu,
	ContextMenuTrigger,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuCheckboxItem,
	ContextMenuRadioItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuShortcut,
	ContextMenuGroup,
	ContextMenuPortal,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuRadioGroup
}
