import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'
import { Button, type ButtonProps } from './button'
import { Input } from './input'

function InputGroup({
	className,
	size = 'default',
	variant = 'default',
	...props
}: React.ComponentProps<'div'> & {
	size?: 'sm' | 'default' | 'lg'
	/** `chrome` sits directly on the window shell, like Button's `chrome`: no fill until hovered or focused, no ring. */
	variant?: 'default' | 'chrome'
}) {
	return (
		<div
			data-slot='input-group'
			data-size={size}
			data-variant={variant}
			role='group'
			className={cn(
				'group/input-group relative flex w-full min-w-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm leading-[18px] transition-[color,background-color,box-shadow] outline-none',
				'has-[>[data-slot=input-group-control]:disabled]:pointer-events-none has-[>[data-slot=input-group-control]:disabled]:opacity-50',
				'has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:items-start has-[>[data-align=block-start]]:gap-0 has-[>[data-align=block-start]]:p-0',
				'has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:items-start has-[>[data-align=block-end]]:gap-0 has-[>[data-align=block-end]]:p-0',
				variant === 'default' &&
					'bg-field-control shadow-ring-input has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-[3px] has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50',
				// Transparent until hovered, like Button's chrome; focus fills rather than
				// drawing a ring over the vibrancy.
				variant === 'chrome' &&
					'hover:bg-muted-overlay has-[[data-slot=input-group-control]:focus-visible]:bg-muted-overlay',
				'has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-[3px] has-[[data-slot][aria-invalid=true]]:ring-destructive/20 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40',
				size === 'sm' && 'h-7',
				size === 'default' && 'h-8',
				// 12px rather than the base 8px so the 4px inset leaves addons on the
				// 8px radius every button in the app uses.
				size === 'lg' &&
					'h-10 gap-2 rounded-2xl p-1 *:data-[slot=input-group-addon]:mx-0',
				className
			)}
			{...props}
		/>
	)
}

const inputGroupAddonVariants = cva(
	"flex shrink-0 items-center text-sm leading-[18px] font-medium text-muted-foreground select-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			// A contained button is pulled out by its own optical inset, as upstream
			// does: its glyph is centred in a larger hit box, so without this it sits
			// further in than plain addon content on the same padding.
			align: {
				'inline-start':
					'order-first justify-center has-[>button]:ml-[-0.3rem] has-[>kbd]:ml-[-0.15rem]',
				'inline-end':
					'order-last justify-center has-[>button]:mr-[-0.3rem] has-[>kbd]:mr-[-0.15rem]',
				'block-start': 'order-first w-full justify-between gap-2 px-2.5 py-2',
				'block-end': 'order-last w-full justify-between gap-2 px-2.5 py-2'
			}
		},
		defaultVariants: {
			align: 'inline-start'
		}
	}
)

function InputGroupAddon({
	className,
	align = 'inline-start',
	onClick,
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>) {
	return (
		<div
			role='group'
			data-slot='input-group-addon'
			data-align={align}
			className={cn(inputGroupAddonVariants({ align }), className)}
			onClick={(event) => {
				onClick?.(event)
				if (event.defaultPrevented) return
				if ((event.target as HTMLElement).closest('button,a,[role="button"]')) return
				event.currentTarget.parentElement
					?.querySelector<HTMLElement>('[data-slot="input-group-control"]')
					?.focus()
			}}
			{...props}
		/>
	)
}

const inputGroupButtonVariants = cva('shrink-0 shadow-none', {
	variants: {
		size: {
			xs: 'h-6 gap-1 rounded-md px-2 text-xs leading-4 [&_svg:not([class*=size-])]:size-3',
			sm: 'h-7 gap-1.5 rounded-lg px-2.5 text-sm leading-[18px]',
			default: 'h-8 gap-1.5 rounded-lg px-2.5 text-sm leading-[18px]',
			'icon-xs': 'size-6 rounded-md p-0 [&_svg:not([class*=size-])]:size-3.5',
			'icon-sm': 'size-7 rounded-lg p-0 [&_svg:not([class*=size-])]:size-3.5'
		},
		/* mirrors Button's shape axis so pill survives the size radius above */
		shape: {
			default: '',
			pill: 'rounded-full'
		}
	},
	defaultVariants: {
		size: 'xs',
		shape: 'default'
	}
})

function InputGroupButton({
	className,
	type = 'button',
	variant = 'ghost',
	size = 'xs',
	shape = 'default',
	...props
}: Omit<ButtonProps, 'size'> & VariantProps<typeof inputGroupButtonVariants>) {
	return (
		<Button
			type={type}
			data-slot='input-group-button'
			data-size={size}
			variant={variant}
			size={size}
			shape={shape}
			className={cn(inputGroupButtonVariants({ size, shape }), className)}
			{...props}
		/>
	)
}

function InputGroupText({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='input-group-text'
			className={cn(
				"flex min-w-0 items-center gap-2 text-sm leading-[18px] font-medium text-muted-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}
		/>
	)
}

function InputGroupInput({ className, ...props }: React.ComponentProps<'input'>) {
	return (
		<Input
			data-slot='input-group-control'
			className={cn(
				'h-auto min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 shadow-none! focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent',
				className
			)}
			{...props}
		/>
	)
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<'textarea'>) {
	return (
		<textarea
			data-slot='input-group-control'
			className={cn(
				'flex min-h-16 w-full min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-2.5 py-2 text-sm leading-[18px] text-foreground shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
				className
			)}
			{...props}
		/>
	)
}

export {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupText,
	InputGroupInput,
	InputGroupTextarea
}
