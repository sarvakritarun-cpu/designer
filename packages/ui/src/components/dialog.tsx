import * as React from 'react'
import { XIcon } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { cn } from '../lib/cn'
import { Button } from './button'

/**
 * Dialog is a pure pass-through to Base UI's `Dialog.Root`. The native
 * browser surface is hidden by `BrowserPane`, which observes the
 * `data-overlay="true"` marker on the overlay and popup below via
 * `OverlayTracker`. No imperative modal registration is required.
 */
function Dialog(props: DialogPrimitive.Root.Props) {
	return <DialogPrimitive.Root data-slot='dialog' {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot='dialog-trigger' {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot='dialog-portal' {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot='dialog-close' {...props} />
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
	return (
		<DialogPrimitive.Backdrop
			data-slot='dialog-overlay'
			data-overlay='true'
			className={cn(
				'fixed inset-0 isolate z-50 bg-black/50 duration-(--duration-fast) ease-smooth-out supports-backdrop-filter:backdrop-blur-xs data-closed:animate-out data-closed:fade-out-0 data-closed:duration-(--duration-quick) data-open:animate-in data-open:fade-in-0',
				className
			)}
			{...props}
		/>
	)
}

function DialogContent({
	className,
	children,
	showCloseButton = true,
	...props
}: DialogPrimitive.Popup.Props & {
	showCloseButton?: boolean
}) {
	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Popup
				data-slot='dialog-content'
				data-overlay='true'
				className={cn(
					'fixed top-1/2 left-1/2 z-50 flex w-full max-h-[calc(100vh-2rem)] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col items-stretch overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl duration-(--duration-fast) ease-smooth-out outline-none sm:max-w-sm data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:duration-(--duration-quick) data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
					className
				)}
				{...props}>
				{children}
				{showCloseButton ? (
					<DialogPrimitive.Close
						data-slot='dialog-close'
						aria-label='Close'
						className='absolute top-[11px] right-[11px] inline-flex size-5 cursor-pointer items-center justify-center rounded-xs border-2 border-transparent text-foreground/70 transition-[background-color,border-color,opacity,transform] outline-none hover:bg-muted focus-visible:border-ring disabled:pointer-events-none disabled:opacity-50 active:scale-95 dark:hover:bg-input/50'>
						<XIcon className='size-4' />
						<span className='sr-only'>Close</span>
					</DialogPrimitive.Close>
				) : null}
			</DialogPrimitive.Popup>
		</DialogPortal>
	)
}

function DialogMedia({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div data-slot='dialog-media-wrapper' className='w-full p-1 pb-0'>
			<div
				data-slot='dialog-media'
				className={cn(
					'flex h-[140px] w-full items-center justify-center overflow-hidden rounded-lg border border-border-soft bg-card-muted text-sm leading-[18px] text-muted-foreground',
					className
				)}
				{...props}
			/>
		</div>
	)
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='dialog-header'
			className={cn('flex flex-col items-start gap-1 p-4 pr-10 text-left', className)}
			{...props}
		/>
	)
}

function DialogBody({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='dialog-body'
			className={cn('flex w-full flex-col items-start px-4 pb-4', className)}
			{...props}
		/>
	)
}

function DialogPlaceholder({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='dialog-placeholder'
			className={cn(
				'flex w-full items-center justify-center rounded-md border border-dashed border-border bg-muted p-5 text-center text-sm leading-[18px] text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function DialogFooter({
	className,
	showCloseButton = false,
	children,
	...props
}: React.ComponentProps<'div'> & {
	showCloseButton?: boolean
}) {
	return (
		<div
			data-slot='dialog-footer'
			className={cn(
				'flex w-full items-center justify-end gap-2 border-t border-border bg-muted/50 px-4 py-2',
				className
			)}
			{...props}>
			{children}
			{showCloseButton ? (
				<DialogPrimitive.Close render={<Button variant='outline'>Close</Button>} />
			) : null}
		</div>
	)
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
	return (
		<DialogPrimitive.Title
			data-slot='dialog-title'
			className={cn(
				'w-full text-[15px] leading-none font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
	return (
		<DialogPrimitive.Description
			data-slot='dialog-description'
			className={cn('w-full text-sm leading-[18px] text-muted-foreground', className)}
			{...props}
		/>
	)
}

export {
	Dialog,
	DialogBody,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogMedia,
	DialogOverlay,
	DialogPlaceholder,
	DialogPortal,
	DialogTitle,
	DialogTrigger
}
