import { type VariantProps, cva } from 'class-variance-authority'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '../lib/cn'

const badgeVariants = cva(
	'group/badge inline-flex w-fit shrink-0 items-center justify-center overflow-hidden border border-transparent font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow] focus-visible:ring-1 focus-visible:ring-ring [&>svg]:pointer-events-none',
	{
		variants: {
			variant: {
				default: 'bg-primary text-primary-foreground',
				secondary: 'bg-secondary text-secondary-foreground',
				outline: 'border-border bg-background text-foreground',
				ghost: 'text-foreground',
				// Categorical tones on the agent-identity palette (`agent-N` +
				// `-bg`/`-border` tokens); the quiet surface form only, like `*-light`.
				// Callers map their categories onto these — see DESIGN.md.
				'agent-1': 'border-agent-1-border bg-agent-1-bg text-agent-1',
				'agent-2': 'border-agent-2-border bg-agent-2-bg text-agent-2',
				'agent-3': 'border-agent-3-border bg-agent-3-bg text-agent-3',
				'agent-4': 'border-agent-4-border bg-agent-4-bg text-agent-4',
				'agent-5': 'border-agent-5-border bg-agent-5-bg text-agent-5',
				info: 'bg-info text-white',
				success: 'bg-success text-white',
				warning: 'bg-warning text-white',
				destructive: 'bg-destructive text-white',
				'primary-light': 'border-primary/10 bg-primary/10 text-primary',
				'info-light': 'border-info/15 bg-info/10 text-info-foreground',
				'success-light': 'border-success/15 bg-success/10 text-success-foreground',
				'warning-light': 'border-warning/15 bg-warning/10 text-warning-foreground',
				'destructive-light':
					'border-destructive/15 bg-destructive/10 text-destructive-foreground',
				'primary-outline': 'border-border bg-background text-primary',
				'info-outline': 'border-border bg-background text-info-foreground',
				'success-outline': 'border-border bg-background text-success-foreground',
				'warning-outline': 'border-border bg-background text-warning-foreground',
				'destructive-outline': 'border-border bg-background text-destructive-foreground',
				white: 'border-border bg-card text-foreground'
			},
			size: {
				xs: 'min-w-4 gap-0.5 px-1 py-0 text-xs leading-4 [&>svg]:size-2.5',
				sm: 'min-w-4.5 gap-1 px-1.5 py-0.25 text-xs leading-4 [&>svg]:size-2.5',
				default: 'min-w-5 gap-1 px-2 py-0.5 text-xs leading-4 [&>svg]:size-3',
				lg: 'min-w-6 gap-1 px-2.5 py-0.75 text-xs leading-4 [&>svg]:size-3',
				xl: 'min-w-7 gap-1.5 px-3 py-1 text-sm [&>svg]:size-3.5',
				count: 'min-w-4 gap-1 px-1 py-0 text-xs leading-4 [&>svg]:size-3'
			},
			radius: {
				default: 'rounded-md',
				full: 'rounded-full'
			},
			shape: {
				solid: '',
				inline: 'gap-1.5 border-transparent bg-transparent px-0'
			},
			pill: {
				true: 'rounded-full'
			}
		},
		compoundVariants: [
			{ variant: 'default', shape: 'inline', className: 'text-foreground' },
			{ variant: 'info', shape: 'inline', className: 'text-info-foreground' },
			{ variant: 'success', shape: 'inline', className: 'text-success-foreground' },
			{ variant: 'warning', shape: 'inline', className: 'text-warning-foreground' },
			{
				variant: 'destructive',
				shape: 'inline',
				className: 'text-destructive-foreground'
			}
		],
		defaultVariants: {
			variant: 'default',
			size: 'default',
			radius: 'full',
			shape: 'solid'
		}
	}
)

export type BadgeProps = useRender.ComponentProps<'span'> &
	VariantProps<typeof badgeVariants>

function Badge({
	className,
	variant = 'default',
	size = 'default',
	radius = 'full',
	shape = 'solid',
	pill,
	render,
	children,
	...props
}: BadgeProps) {
	return useRender({
		defaultTagName: 'span',
		props: mergeProps<'span'>(
			{
				className: cn(badgeVariants({ variant, size, radius, shape, pill }), className),
				children: (
					<>
						{shape === 'inline' ? (
							<span aria-hidden className='size-1.5 shrink-0 rounded-full bg-current' />
						) : null}
						{children}
					</>
				)
			},
			props
		),
		render,
		state: {
			slot: 'badge',
			variant
		}
	})
}

export { Badge, badgeVariants }
