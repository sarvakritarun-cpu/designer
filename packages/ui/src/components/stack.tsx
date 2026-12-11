import type { ComponentProps } from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const stackVariants = cva('flex w-full flex-col', {
	variants: {
		surface: {
			panel: 'gap-5',
			page: 'gap-8'
		}
	},
	defaultVariants: {
		surface: 'panel'
	}
})

type GroundProps = ComponentProps<'div'> & VariantProps<typeof stackVariants>

function Stack({ className, surface, ...props }: GroundProps) {
	return (
		<div
			data-slot='stack'
			data-surface={surface ?? 'panel'}
			className={cn(stackVariants({ surface }), className)}
			{...props}
		/>
	)
}

export { Stack, stackVariants }
