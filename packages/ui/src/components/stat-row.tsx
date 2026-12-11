import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Text } from './text'

type StatRowSize = 'sm' | 'xs'

type StatRowLabelProps = ComponentProps<typeof Text> & { size?: StatRowSize }

function StatRowLabel({ size = 'sm', ...props }: StatRowLabelProps) {
	return <Text as='p' variant={size} tone='muted' {...props} />
}

type StatRowValueProps = ComponentProps<typeof Text>

function StatRowValue({ className, ...props }: StatRowValueProps) {
	return (
		<Text
			as='div'
			variant='xs'
			weight='medium'
			className={cn('max-w-36 break-words', className)}
			mono
			{...props}
		/>
	)
}

type StatRowProps = Omit<ComponentProps<'div'>, 'children'> & {
	children?: ReactNode
	label?: ReactNode
	size?: StatRowSize
	tone?: StatRowValueProps['tone']
	value?: ReactNode
}

function StatRow({
	children,
	className,
	label,
	size,
	tone,
	value,
	...props
}: StatRowProps) {
	return (
		<div
			data-slot='stat-row'
			className={cn('flex w-full items-center justify-between', className)}
			{...props}>
			{children ?? (
				<>
					<StatRowLabel size={size}>{label}</StatRowLabel>
					<StatRowValue tone={tone}>{value}</StatRowValue>
				</>
			)}
		</div>
	)
}

export { StatRow, StatRowLabel, StatRowValue }
export type { StatRowLabelProps, StatRowProps, StatRowSize, StatRowValueProps }
