import * as React from 'react'
import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import { cn } from '../lib/cn'

function Popover({ ...props }: PopoverPrimitive.Root.Props) {
	return <PopoverPrimitive.Root data-slot='popover' {...props} />
}

function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
	return <PopoverPrimitive.Trigger data-slot='popover-trigger' {...props} />
}

function PopoverContent({
	className,
	align = 'center',
	alignOffset = 0,
	side = 'bottom',
	sideOffset = 4,
	anchor,
	collisionAvoidance,
	collisionBoundary,
	collisionPadding,
	portalContainer,
	positionerClassName,
	size = 'default',
	appearance = 'default',
	...props
}: PopoverPrimitive.Popup.Props &
	Pick<
		PopoverPrimitive.Positioner.Props,
		| 'align'
		| 'alignOffset'
		| 'side'
		| 'sideOffset'
		| 'anchor'
		| 'collisionAvoidance'
		| 'collisionBoundary'
		| 'collisionPadding'
	> & {
		portalContainer?: PopoverPrimitive.Portal.Props['container']
		positionerClassName?: string
		/** `calendar` hugs its content; ported from the playground's audit-ui popover. */
		size?: 'default' | 'calendar'
		appearance?: 'default' | 'framed'
	}) {
	return (
		<PopoverPrimitive.Portal container={portalContainer}>
			<PopoverPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				anchor={anchor}
				collisionAvoidance={collisionAvoidance}
				collisionBoundary={collisionBoundary}
				collisionPadding={collisionPadding}
				className={cn('isolate z-[100]', positionerClassName)}>
				<PopoverPrimitive.Popup
					data-slot='popover-content'
					data-overlay='true'
					data-size={size}
					data-appearance={appearance}
					className={cn(
						'z-[100] origin-(--transform-origin) overflow-hidden bg-popover p-0 text-sm leading-[18px] text-popover-foreground shadow-ring-md outline-hidden duration-(--duration-quick) data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
						size === 'default' ? 'w-80' : 'w-auto',
						appearance === 'default' ? 'rounded-lg' : 'rounded-xl',
						className
					)}
					{...props}
				/>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	)
}

function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='popover-header'
			className={cn('flex flex-col gap-2.5 px-3.5 py-2.5', className)}
			{...props}
		/>
	)
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
	return (
		<PopoverPrimitive.Title
			data-slot='popover-title'
			className={cn(
				'text-sm leading-[18px] font-medium text-popover-foreground',
				className
			)}
			{...props}
		/>
	)
}

function PopoverDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
	return (
		<PopoverPrimitive.Description
			data-slot='popover-description'
			className={cn('font-normal text-muted-foreground', className)}
			{...props}
		/>
	)
}

function PopoverBody({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='popover-body'
			className={cn('flex flex-col items-start overflow-hidden px-3.5 pb-2.5', className)}
			{...props}
		/>
	)
}

function PopoverFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='popover-footer'
			className={cn(
				'flex items-center justify-end gap-2 border-t border-border bg-background/50 px-3.5 py-2',
				className
			)}
			{...props}
		/>
	)
}

function PopoverClose({ ...props }: PopoverPrimitive.Close.Props) {
	return <PopoverPrimitive.Close data-slot='popover-close' {...props} />
}

export {
	Popover,
	PopoverTrigger,
	PopoverContent,
	PopoverHeader,
	PopoverTitle,
	PopoverDescription,
	PopoverBody,
	PopoverFooter,
	PopoverClose
}
