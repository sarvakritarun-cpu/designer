import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CircleAlert } from 'lucide-react'
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog'
import { cn } from '../lib/cn'
import { Button, type ButtonProps } from './button'

const alertDialogContentVariants = cva(
	'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col items-end overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl duration-(--duration-fast) ease-smooth-out outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:duration-(--duration-quick) data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
	{
		variants: {
			size: {
				default:
					'max-w-[384px] [&>[data-slot=alert-dialog-header]]:items-start [&>[data-slot=alert-dialog-header]]:gap-4 [&>[data-slot=alert-dialog-header]]:text-left',
				sm: 'max-w-[320px] [&>[data-slot=alert-dialog-footer]]:grid [&>[data-slot=alert-dialog-footer]]:grid-cols-2 [&>[data-slot=alert-dialog-footer]]:justify-stretch [&>[data-slot=alert-dialog-footer]>[data-slot=alert-dialog-action]]:w-full [&>[data-slot=alert-dialog-footer]>[data-slot=alert-dialog-cancel]]:w-full [&>[data-slot=alert-dialog-header]]:flex-col [&>[data-slot=alert-dialog-header]]:items-center [&>[data-slot=alert-dialog-header]]:gap-3.5 [&>[data-slot=alert-dialog-header]]:text-center'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

type AlertDialogContextValue = {
	size: NonNullable<VariantProps<typeof alertDialogContentVariants>['size']>
	destructive: boolean
}

const AlertDialogContext = React.createContext<AlertDialogContextValue>({
	size: 'default',
	destructive: false
})

function useAlertDialogContext() {
	return React.useContext(AlertDialogContext)
}

function AlertDialog(props: AlertDialogPrimitive.Root.Props) {
	return <AlertDialogPrimitive.Root data-slot='alert-dialog' {...props} />
}

function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
	return <AlertDialogPrimitive.Trigger data-slot='alert-dialog-trigger' {...props} />
}

function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
	return <AlertDialogPrimitive.Portal data-slot='alert-dialog-portal' {...props} />
}

function AlertDialogOverlay({
	className,
	...props
}: AlertDialogPrimitive.Backdrop.Props) {
	return (
		<AlertDialogPrimitive.Backdrop
			data-slot='alert-dialog-overlay'
			data-overlay='true'
			className={cn(
				'fixed inset-0 isolate z-50 bg-black/50 duration-(--duration-fast) ease-smooth-out supports-backdrop-filter:backdrop-blur-xs data-closed:animate-out data-closed:fade-out-0 data-closed:duration-(--duration-quick) data-open:animate-in data-open:fade-in-0',
				className
			)}
			{...props}
		/>
	)
}

function AlertDialogContent({
	className,
	children,
	size = 'default',
	destructive = false,
	...props
}: AlertDialogPrimitive.Popup.Props &
	VariantProps<typeof alertDialogContentVariants> & {
		destructive?: boolean
	}) {
	return (
		<AlertDialogPortal>
			<AlertDialogOverlay />
			<AlertDialogPrimitive.Popup
				data-slot='alert-dialog-content'
				data-overlay='true'
				data-destructive={destructive || undefined}
				className={cn(alertDialogContentVariants({ size }), className)}
				{...props}>
				<AlertDialogContext.Provider value={{ size: size ?? 'default', destructive }}>
					{children}
				</AlertDialogContext.Provider>
			</AlertDialogPrimitive.Popup>
		</AlertDialogPortal>
	)
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='alert-dialog-header'
			className={cn('flex w-full p-4', className)}
			{...props}
		/>
	)
}

function AlertDialogMedia({
	className,
	children,
	destructive,
	...props
}: React.ComponentProps<'div'> & {
	destructive?: boolean
}) {
	const context = useAlertDialogContext()
	const isDestructive = destructive ?? context.destructive

	return (
		<div
			data-slot='alert-dialog-media'
			className={cn(
				'flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md [&_svg]:size-3.5',
				isDestructive
					? 'bg-custom-destructive-10-dark-destructive-20 text-destructive'
					: 'bg-muted text-foreground',
				className
			)}
			{...props}>
			{children ?? <CircleAlert className='size-3.5' />}
		</div>
	)
}

function AlertDialogText({ className, ...props }: React.ComponentProps<'div'>) {
	const { size } = useAlertDialogContext()

	return (
		<div
			data-slot='alert-dialog-text'
			className={cn(
				'flex min-w-px flex-col gap-1.5',
				size === 'default' ? 'flex-1 items-start' : 'w-full items-start',
				className
			)}
			{...props}
		/>
	)
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='alert-dialog-footer'
			className={cn(
				'flex w-full items-center justify-end gap-2 border-t border-border bg-muted/50 px-4 py-2',
				className
			)}
			{...props}
		/>
	)
}

function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
	return (
		<AlertDialogPrimitive.Title
			data-slot='alert-dialog-title'
			className={cn(
				'w-full text-base leading-normal font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function AlertDialogDescription({
	className,
	...props
}: AlertDialogPrimitive.Description.Props) {
	return (
		<AlertDialogPrimitive.Description
			data-slot='alert-dialog-description'
			className={cn('w-full text-sm leading-snug text-muted-foreground', className)}
			{...props}
		/>
	)
}

function AlertDialogCancel({ className, ...props }: AlertDialogPrimitive.Close.Props) {
	const context = useAlertDialogContext()

	return (
		<AlertDialogPrimitive.Close
			data-slot='alert-dialog-cancel'
			render={
				<Button
					variant='outline'
					className={cn(context.size === 'sm' && 'w-full', className)}
				/>
			}
			{...props}
		/>
	)
}

type AlertDialogActionProps = Omit<ButtonProps, 'variant'> & {
	destructive?: boolean
}

function AlertDialogAction({ className, destructive, ...props }: AlertDialogActionProps) {
	const context = useAlertDialogContext()

	return (
		<Button
			{...props}
			data-slot='alert-dialog-action'
			variant={(destructive ?? context.destructive) ? 'destructive' : 'default'}
			className={cn(context.size === 'sm' && 'w-full', className)}
		/>
	)
}

export {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogText,
	AlertDialogTitle,
	AlertDialogTrigger
}
