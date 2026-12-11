import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const linkVariants = cva('', {
	variants: {
		variant: {
			default: '',
			text: 'cursor-pointer underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:underline'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
})

export type LinkProps = React.ComponentProps<'a'> & VariantProps<typeof linkVariants>

export function Link({ className, variant = 'default', ...props }: LinkProps) {
	return (
		<a data-slot='link' className={cn(linkVariants({ variant }), className)} {...props} />
	)
}
