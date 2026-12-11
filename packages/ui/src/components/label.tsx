import type { ComponentProps } from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'

const labelVariants = cva(
	'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
	{
		variants: {
			variant: {
				default: 'text-foreground',
				muted: 'text-muted-foreground'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

export interface LabelProps
	extends ComponentProps<'label'>, VariantProps<typeof labelVariants> {}

function Label({ className, variant, ...props }: LabelProps) {
	return (
		<label
			data-slot='label'
			className={cn(labelVariants({ variant }), className)}
			{...props}
		/>
	)
}

export { Label, labelVariants }
