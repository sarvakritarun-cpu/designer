import { type VariantProps, cva } from 'class-variance-authority'
import { Separator as SeparatorPrimitive } from '@base-ui/react/separator'
import { cn } from '../lib/cn'

const separatorVariants = cva('shrink-0 bg-border-soft', {
	variants: {
		orientation: {
			horizontal: 'h-px w-full',
			vertical: 'h-5 w-px'
		}
	},
	defaultVariants: {
		orientation: 'horizontal'
	}
})

type SeparatorProps = Omit<SeparatorPrimitive.Props, 'orientation'> &
	VariantProps<typeof separatorVariants>

function Separator({ className, orientation = 'horizontal', ...props }: SeparatorProps) {
	const resolvedOrientation = orientation ?? 'horizontal'

	return (
		<SeparatorPrimitive
			data-slot='separator'
			orientation={resolvedOrientation}
			className={cn(separatorVariants({ orientation: resolvedOrientation }), className)}
			{...props}
		/>
	)
}

export { Separator, separatorVariants }
export type { SeparatorProps }
