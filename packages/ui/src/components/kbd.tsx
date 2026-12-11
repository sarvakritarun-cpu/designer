import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'

type KbdProps = ComponentProps<'kbd'> & {
	background?: 'default' | 'primary'
}

function Kbd({ className, background = 'default', ...props }: KbdProps) {
	return (
		<kbd
			data-slot='kbd'
			data-background={background}
			className={cn(
				'pointer-events-none inline-flex h-5 w-fit min-w-5 items-center justify-center gap-1 rounded-sm border border-border px-1 font-sans text-xs leading-4 font-medium select-none [&_svg:not([class*=size-])]:size-3',
				'data-[background=default]:bg-muted data-[background=default]:text-muted-foreground data-[background=default]:border-border',
				'data-[background=primary]:bg-muted-overlay data-[background=primary]:text-background data-[background=primary]:border-border-overlay',
				'in-data-[slot=tooltip-content]:bg-muted-overlay in-data-[slot=tooltip-content]:text-background in-data-[slot=tooltip-content]:border-border-overlay',

				className
			)}
			{...props}
		/>
	)
}

function KbdGroup({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			data-slot='kbd-group'
			className={cn('inline-flex items-center gap-1', className)}
			{...props}
		/>
	)
}

function KbdSeparator({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			data-slot='kbd-separator'
			className={cn('text-xs leading-4 text-muted-foreground select-none', className)}
			{...props}>
			+
		</span>
	)
}

export { Kbd, KbdGroup, KbdSeparator }
