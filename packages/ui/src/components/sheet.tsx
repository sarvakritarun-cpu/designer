import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { XIcon } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { cn } from '../lib/cn'

const SHEET_BACKDROP_TRANSITION =
	'opacity-100 transition-opacity duration-(--duration-quick) ease-out data-[starting-style]:opacity-0 data-[ending-style]:opacity-0'

const sheetViewportVariants = cva(
	'fixed inset-0 z-[51] flex p-0 outline-none pointer-events-none',
	{
		variants: {
			side: {
				right: 'items-stretch justify-end',
				left: 'items-stretch justify-start',
				top: 'items-start justify-center',
				bottom: 'items-end justify-center'
			}
		},
		defaultVariants: {
			side: 'right'
		}
	}
)

const sheetContentVariants = cva(
	'pointer-events-auto relative z-[51] flex flex-col items-end gap-4 overflow-hidden bg-background p-4 text-foreground shadow-lg transition-transform duration-(--duration-fast) ease-out',
	{
		variants: {
			side: {
				right:
					'h-full w-full max-w-sm border-l border-border translate-x-0 data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full',
				left: 'h-full w-full max-w-sm border-r border-border translate-x-0 data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full',
				top: 'h-[min(100vh,520px)] w-full border-b border-border translate-y-0 data-[starting-style]:-translate-y-full data-[ending-style]:-translate-y-full',
				bottom:
					'h-[min(100vh,520px)] w-full border-t border-border translate-y-0 data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full'
			},
			size: {
				default: '',
				wide: 'w-[min(100vw,1200px)] max-w-[calc(100vw-3rem)] sm:max-w-[calc(100vw-5rem)]'
			},
			layout: {
				default: '',
				workspace: 'items-stretch gap-0 p-0'
			}
		},
		defaultVariants: {
			side: 'right',
			size: 'default',
			layout: 'default'
		}
	}
)

type SheetSide = NonNullable<VariantProps<typeof sheetContentVariants>['side']>
type SheetSize = NonNullable<VariantProps<typeof sheetContentVariants>['size']>
type SheetLayout = NonNullable<VariantProps<typeof sheetContentVariants>['layout']>

function Sheet(props: DialogPrimitive.Root.Props) {
	return <DialogPrimitive.Root data-slot='sheet' {...props} />
}

type SheetTriggerProps = DialogPrimitive.Trigger.Props & { asChild?: boolean }

function SheetTrigger({ asChild, children, render, ...props }: SheetTriggerProps) {
	if (asChild && React.isValidElement(children)) {
		return (
			<DialogPrimitive.Trigger
				data-slot='sheet-trigger'
				{...props}
				className={cn('cursor-pointer', props.className)}
				nativeButton={false}
				render={children}
			/>
		)
	}

	return (
		<DialogPrimitive.Trigger
			data-slot='sheet-trigger'
			{...props}
			className={cn('cursor-pointer', props.className)}
			render={render}>
			{children}
		</DialogPrimitive.Trigger>
	)
}

function SheetClose({ ...props }: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot='sheet-close' {...props} />
}

function SheetPortal({ ...props }: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot='sheet-portal' {...props} />
}

function SheetOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
	return (
		<DialogPrimitive.Backdrop
			data-slot='sheet-overlay'
			data-overlay='true'
			className={cn(
				'fixed inset-0 z-50 bg-foreground/10',
				SHEET_BACKDROP_TRANSITION,
				className
			)}
			{...props}
		/>
	)
}

type SheetCloseIconProps = React.ComponentProps<'span'> & {
	state?: 'default' | 'hover' | 'focus'
}

function SheetCloseIcon({ state = 'default', className, ...props }: SheetCloseIconProps) {
	return (
		<span
			data-slot='sheet-close-icon'
			data-state={state}
			className={cn(
				'flex size-4 items-center justify-center rounded-xs text-foreground transition-opacity',
				state === 'default' && 'opacity-70',
				state === 'hover' && 'opacity-100',
				state === 'focus' && 'opacity-70 ring-2 ring-ring',
				className
			)}
			{...props}>
			<XIcon aria-hidden className='size-4 shrink-0' />
		</span>
	)
}

function SheetContent({
	className,
	children,
	side = 'right',
	size = 'default',
	layout = 'default',
	showCloseButton = true,
	...props
}: DialogPrimitive.Popup.Props & {
	side?: SheetSide
	size?: SheetSize
	layout?: SheetLayout
	showCloseButton?: boolean
}) {
	return (
		<SheetPortal>
			<SheetOverlay />
			<DialogPrimitive.Viewport className={cn(sheetViewportVariants({ side }))}>
				<DialogPrimitive.Popup
					data-slot='sheet-content'
					data-overlay='true'
					className={cn(sheetContentVariants({ side, size, layout }), className)}
					{...props}>
					{children}
					{showCloseButton ? (
						<DialogPrimitive.Close
							data-slot='sheet-close'
							aria-label='Close'
							className='group/sheet-close absolute top-4 right-4 flex size-4 cursor-pointer items-center justify-center rounded-xs outline-none disabled:pointer-events-none disabled:opacity-50'>
							<SheetCloseIcon className='group-hover/sheet-close:opacity-100 group-focus-visible/sheet-close:ring-2 group-focus-visible/sheet-close:ring-ring' />
							<span className='sr-only'>Close</span>
						</DialogPrimitive.Close>
					) : null}
				</DialogPrimitive.Popup>
			</DialogPrimitive.Viewport>
		</SheetPortal>
	)
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sheet-header'
			className={cn('flex w-full flex-col items-start gap-0.5 pr-6', className)}
			{...props}
		/>
	)
}

function SheetBody({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sheet-body'
			className={cn(
				'flex min-h-0 w-full flex-1 flex-col items-start overflow-auto',
				className
			)}
			{...props}
		/>
	)
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sheet-footer'
			className={cn(
				'mt-auto flex w-full flex-col items-start gap-2 overflow-hidden',
				className
			)}
			{...props}
		/>
	)
}

function SheetTitle({ className, ...props }: DialogPrimitive.Title.Props) {
	return (
		<DialogPrimitive.Title
			data-slot='sheet-title'
			className={cn(
				'w-full text-base leading-[22px] font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function SheetDescription({ className, ...props }: DialogPrimitive.Description.Props) {
	return (
		<DialogPrimitive.Description
			data-slot='sheet-description'
			className={cn(
				'w-full text-sm leading-[18px] font-normal text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function SheetPlaceholder({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sheet-placeholder'
			className={cn(
				'flex min-h-0 w-full flex-1 items-center justify-center rounded-md border border-dashed border-border bg-muted p-5 text-center text-sm leading-[18px] text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

export {
	Sheet,
	SheetBody,
	SheetClose,
	SheetCloseIcon,
	SheetContent,
	sheetContentVariants,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetOverlay,
	SheetPlaceholder,
	SheetPortal,
	SheetTitle,
	SheetTrigger,
	sheetViewportVariants
}

export type { SheetLayout, SheetSize, SheetSide }
