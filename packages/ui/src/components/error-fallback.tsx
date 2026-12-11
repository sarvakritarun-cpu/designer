import { AlertCircle } from 'lucide-react'
import { type FallbackProps } from 'react-error-boundary'
import { cn } from '../lib/cn'
import { Button } from './button'
import { EmptyState } from './empty'

interface ErrorFallbackProps extends FallbackProps {
	title?: string
	description?: string
	actionLabel?: string
	className?: string
}

export function ErrorFallback({
	resetErrorBoundary,
	title = 'Something went wrong',
	description = 'Try again, or reload the page.',
	actionLabel = 'Try again',
	className
}: ErrorFallbackProps) {
	return (
		<EmptyState.Root className={cn('h-full p-4', className)}>
			<EmptyState.Header>
				<EmptyState.Icon variant='destructive' icon={AlertCircle} />
				<EmptyState.Title>{title}</EmptyState.Title>
				<EmptyState.Description>{description}</EmptyState.Description>
			</EmptyState.Header>
			<EmptyState.Actions>
				<Button variant='outline' onClick={resetErrorBoundary}>
					{actionLabel}
				</Button>
			</EmptyState.Actions>
		</EmptyState.Root>
	)
}
