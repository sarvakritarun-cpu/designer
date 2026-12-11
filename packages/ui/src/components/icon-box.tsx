import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

const sizeMap = {
	sm: 'size-8 p-1.5 [&>svg]:size-3.5',
	md: 'size-10 p-1.5 [&>svg]:size-4'
} as const

interface IconBoxProps {
	size?: keyof typeof sizeMap
	className?: string
	children: ReactNode
}

export function IconBox({ size = 'sm', className, children }: IconBoxProps) {
	return (
		<div
			className={cn(
				'flex items-center justify-center bg-muted-foreground/15 rounded-lg text-muted-foreground',
				sizeMap[size],
				className
			)}>
			{children}
		</div>
	)
}
