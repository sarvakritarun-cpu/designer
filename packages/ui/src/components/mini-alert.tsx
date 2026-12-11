import { cva } from 'class-variance-authority'
import { CircleHelp, TriangleAlert } from 'lucide-react'
import { cn } from '../lib/cn'

interface MiniAlertProps {
	variant: 'default' | 'destructive' | 'warning'
	type?: 'alert' | 'help'
	background?: 'default' | 'destructive' | 'warning'
	title: string
}

const miniAlertVariants = cva('flex items-center text-xs font-semibold', {
	variants: {
		variant: {
			default: 'text-foreground',
			destructive: 'text-destructive',
			warning: 'text-warning'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
})

const miniAlertBgVariants = cva(
	'inline-flex items-center justify-center rounded-md p-1 shadow-xs',
	{
		variants: {
			background: {
				default: 'bg-muted text-foreground',
				destructive: 'bg-destructive-foreground text-destructive',
				warning: 'bg-warning-foreground text-warning'
			}
		},
		defaultVariants: {
			background: 'default'
		}
	}
)

export function MiniAlert({
	variant,
	type = 'alert',
	background = 'default',
	title
}: MiniAlertProps) {
	return (
		<div className={cn('flex items-center gap-2 ', miniAlertVariants({ variant }))}>
			<div className={cn(miniAlertBgVariants({ background }))}>
				{type === 'alert' && <TriangleAlert size={16} />}
				{type === 'help' && <CircleHelp size={16} />}
			</div>
			<p className='text-sm font-medium flex-1'>{title}</p>
			<CircleHelp size={16} />
		</div>
	)
}
