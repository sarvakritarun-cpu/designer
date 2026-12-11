import { type ElementType, type ReactNode } from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

export const textVariants = cva('', {
	variants: {
		variant: {
			xs: 'text-xs',
			sm: 'text-sm',
			base: 'text-base',
			lg: 'text-lg',
			'2xl': 'text-2xl',
			'3xl': 'text-3xl'
		},
		weight: {
			normal: 'font-normal',
			medium: 'font-medium'
		},
		tone: {
			foreground: 'text-foreground',
			muted: 'text-muted-foreground',
			subtle: 'text-muted-foreground-subtle',
			success: 'text-success-foreground',
			warning: 'text-warning-foreground',
			info: 'text-info-foreground',
			destructive: 'text-destructive',
			inherit: 'text-inherit',
			'inherit-muted': 'text-inherit opacity-65'
		},
		mono: {
			true: 'font-mono tabular-nums'
		},
		numeric: {
			true: 'tabular-nums'
		},
		truncate: {
			true: 'min-w-0 truncate'
		},
		decoration: {
			none: '',
			strike: 'line-through'
		}
	},
	defaultVariants: {
		variant: 'sm',
		weight: 'normal'
	}
})

interface TextProps extends VariantProps<typeof textVariants> {
	as?: ElementType
	className?: string
	children: ReactNode
}

export function Text({
	as: Component = 'p',
	className,
	variant,
	weight,
	tone,
	mono,
	numeric,
	truncate,
	decoration,
	children,
	...props
}: TextProps) {
	return (
		<Component
			data-slot='text'
			className={cn(
				textVariants({ variant, weight, tone, mono, numeric, truncate, decoration }),
				className
			)}
			{...props}>
			{children}
		</Component>
	)
}
