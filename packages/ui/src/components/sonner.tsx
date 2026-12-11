import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { useTheme } from 'next-themes'
import {
	Toaster as SonnerPrimitive,
	type ToastClassnames,
	type ToasterProps
} from 'sonner'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import {
	SonnerErrorIcon,
	SonnerInfoIcon,
	SonnerSuccessIcon,
	SonnerWarningIcon
} from '../icons/sonner-icons'
import { cn } from '../lib/cn'
import { Spinner } from './spinner'

type SonnerIconType = 'success' | 'info' | 'warning' | 'error' | 'loading'

const SONNER_ICONS: Record<
	SonnerIconType,
	React.ComponentType<React.ComponentProps<'svg'>> | null
> = {
	success: SonnerSuccessIcon,
	info: SonnerInfoIcon,
	warning: SonnerWarningIcon,
	error: SonnerErrorIcon,
	loading: null
}

const sonnerIconVariants = cva('flex size-4 shrink-0 items-center justify-center', {
	variants: {
		type: {
			success: 'text-success',
			info: 'text-muted-foreground-icon',
			warning: 'text-warning',
			error: 'text-destructive',
			loading: 'text-muted-foreground-icon'
		}
	},
	defaultVariants: {
		type: 'success'
	}
})

const sonnerActionVariants = cva(
	'inline-flex h-6 shrink-0 cursor-pointer items-center justify-center rounded-sm px-2 text-xs font-medium leading-4 shadow-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
	{
		variants: {
			variant: {
				default: 'bg-primary text-primary-foreground hover:bg-primary/90',
				secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

const sonnerToastVariants = cva(
	'flex w-[336px] items-center gap-2 overflow-hidden rounded-md bg-popover p-3 text-sm leading-[18px] text-popover-foreground shadow-ring-md outline-none',
	{
		variants: {
			state: {
				default: '',
				focus: 'ring-[3px] ring-ring/50'
			}
		},
		defaultVariants: {
			state: 'default'
		}
	}
)

const sonnerFocusClassName =
	'focus-within:ring-[3px] focus-within:ring-ring/50 focus-visible:ring-[3px] focus-visible:ring-ring/50'

const defaultToastClassNames: ToastClassnames = {
	toast: cn(sonnerToastVariants(), sonnerFocusClassName),
	content: 'flex min-w-0 flex-1 flex-col gap-0.5',
	title: 'w-full text-sm font-medium leading-[18px] text-popover-foreground',
	description: 'w-full text-sm font-normal leading-[18px] text-muted-foreground',
	icon: 'relative mr-0 flex size-4 shrink-0 items-center justify-center text-foreground',
	loader:
		'!static !top-auto !left-auto flex !transform-none items-center justify-center [--size:20px] [&_.sonner-loading-bar]:bg-muted-foreground-icon',
	actionButton: sonnerActionVariants({ variant: 'default' }),
	cancelButton: sonnerActionVariants({ variant: 'secondary' }),
	closeButton:
		'absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-popover p-0 text-muted-foreground-icon shadow-ring-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:size-3'
}

const defaultSonnerIcons = {
	success: <SonnerIcon type='success' />,
	info: <SonnerIcon type='info' />,
	warning: <SonnerIcon type='warning' />,
	error: <SonnerIcon type='error' />,
	loading: <SonnerIcon type='loading' />
} satisfies ToasterProps['icons']

function mergeToastClassNames(classNames?: ToastClassnames): ToastClassnames {
	if (!classNames) {
		return defaultToastClassNames
	}

	return Object.entries(classNames).reduce<ToastClassnames>(
		(acc, [key, value]) => ({
			...acc,
			[key]: cn(acc[key as keyof ToastClassnames], value)
		}),
		{ ...defaultToastClassNames }
	)
}

type SonnerIconProps = React.ComponentProps<'span'> & {
	type?: SonnerIconType
}

function SonnerIcon({
	className,
	type = 'success',
	'aria-hidden': ariaHidden = true,
	...props
}: SonnerIconProps) {
	const Icon = SONNER_ICONS[type]

	return (
		<span
			data-slot='sonner-icon'
			aria-hidden={ariaHidden}
			className={cn(sonnerIconVariants({ type }), className)}
			{...props}>
			{Icon ? <Icon className='size-4' /> : <Spinner size='4' />}
		</span>
	)
}

type SonnerActionProps = ButtonPrimitive.Props & VariantProps<typeof sonnerActionVariants>

function SonnerAction({
	className,
	variant = 'default',
	type = 'button',
	...props
}: SonnerActionProps) {
	return (
		<ButtonPrimitive
			data-slot='sonner-action'
			type={type}
			className={cn(sonnerActionVariants({ variant }), className)}
			{...props}
		/>
	)
}

type SonnerToastProps = React.ComponentProps<'div'> &
	VariantProps<typeof sonnerToastVariants> & {
		action?: boolean | React.ReactNode
		description?: React.ReactNode
		icon?: boolean | React.ReactNode
		title?: React.ReactNode
		type?: SonnerIconType
	}

function SonnerToast({
	action = false,
	children,
	className,
	description,
	icon = false,
	state = 'default',
	title = 'Title Text',
	type = 'success',
	...props
}: SonnerToastProps) {
	const resolvedIcon = icon === true ? <SonnerIcon type={type} /> : icon
	const resolvedAction = action === true ? <SonnerAction>Undo</SonnerAction> : action
	const role = type === 'error' || type === 'warning' ? 'alert' : 'status'

	return (
		<div
			data-slot='sonner-toast'
			role={role}
			className={cn(sonnerToastVariants({ state }), className)}
			{...props}>
			{resolvedIcon}
			<div className='flex min-w-0 flex-1 flex-col gap-0.5'>
				<div className='w-full text-sm font-medium leading-[18px] text-popover-foreground'>
					{title}
				</div>
				{description ? (
					<div className='w-full text-sm font-normal leading-[18px] text-muted-foreground'>
						{description}
					</div>
				) : null}
				{children}
			</div>
			{resolvedAction}
		</div>
	)
}

function Toaster({ className, icons, style, toastOptions, ...props }: ToasterProps) {
	const { theme = 'system' } = useTheme()

	return (
		<SonnerPrimitive
			theme={theme as ToasterProps['theme']}
			className={cn('toaster group', className)}
			icons={{ ...defaultSonnerIcons, ...icons }}
			style={
				{
					'--normal-bg': 'var(--popover)',
					'--normal-text': 'var(--popover-foreground)',
					'--normal-border': 'var(--border)',
					'--success-bg': 'var(--popover)',
					'--success-text': 'var(--popover-foreground)',
					'--success-border': 'var(--border)',
					'--info-bg': 'var(--popover)',
					'--info-text': 'var(--popover-foreground)',
					'--info-border': 'var(--border)',
					'--warning-bg': 'var(--popover)',
					'--warning-text': 'var(--popover-foreground)',
					'--warning-border': 'var(--border)',
					'--error-bg': 'var(--popover)',
					'--error-text': 'var(--popover-foreground)',
					'--error-border': 'var(--border)',
					'--border-radius': '6px',
					'--width': '336px',
					...style
				} as React.CSSProperties
			}
			toastOptions={{
				...toastOptions,
				unstyled: toastOptions?.unstyled ?? true,
				classNames: mergeToastClassNames(toastOptions?.classNames)
			}}
			{...props}
		/>
	)
}

export {
	Toaster,
	SonnerAction,
	SonnerIcon,
	SonnerToast,
	defaultToastClassNames,
	sonnerActionVariants,
	sonnerToastVariants
}
export type { SonnerActionProps, SonnerIconProps, SonnerToastProps, SonnerIconType }
