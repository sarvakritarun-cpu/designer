/**
 * Redesigned Toggle (Figma UI Refresh).
 *
 * Separate from `src/components/ui/toggle.tsx` because the refresh changes the
 * default dimensions, icon slot sizing, pressed/hover colors, and outline
 * treatment. The legacy component is widely used and keeps its current
 * `data-[pressed]` styling untouched.
 */
import { type VariantProps, cva } from 'class-variance-authority'
import { Toggle as TogglePrimitive } from '@base-ui/react/toggle'
import { cn } from '../lib/cn'

const toggleVariants = cva(
	"inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-transparent text-sm leading-[18px] font-medium text-foreground select-none outline-none transition-[background-color,border-color,color,box-shadow] hover:bg-muted hover:text-muted-foreground hover:[&_svg]:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:!bg-transparent disabled:opacity-50 data-[pressed]:bg-accent data-[pressed]:text-foreground data-[pressed]:[&_svg]:text-muted-foreground-icon aria-[pressed=true]:bg-accent aria-[pressed=true]:text-foreground aria-[pressed=true]:[&_svg]:text-muted-foreground-icon [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:text-muted-foreground-icon [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			variant: {
				default: 'bg-transparent',
				outline:
					'border-border bg-muted hover:border-border hover:bg-background hover:text-accent-foreground hover:[&_svg]:text-muted-foreground-icon focus-visible:border-ring disabled:bg-transparent data-[pressed]:border-border aria-[pressed=true]:border-border'
			},
			size: {
				default: 'h-8 min-w-16 px-2.5 py-2',
				sm: 'h-7 min-w-16 px-2.5 py-1.5',
				lg: 'h-9 min-w-[68px] gap-2 px-2.5 py-2.5',
				'icon-xs': 'size-6'
			}
		},
		defaultVariants: {
			variant: 'default',
			size: 'default'
		}
	}
)

type ToggleProps = TogglePrimitive.Props & VariantProps<typeof toggleVariants>

function Toggle({ className, variant, size, ...props }: ToggleProps) {
	return (
		<TogglePrimitive
			data-slot='toggle'
			className={cn(toggleVariants({ variant, size }), className)}
			{...props}
		/>
	)
}

export { Toggle, toggleVariants }
export type { ToggleProps }
