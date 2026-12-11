import { StatusDot, StatusDotStatus } from './status-dot'

type SeverityCountProps = {
	status: StatusDotStatus
	count: number
}

export function SeverityCount({ status, count }: SeverityCountProps) {
	return (
		<span className='inline-flex items-center gap-1'>
			<StatusDot status={status} />
			<span className='font-mono text-xs font-medium tabular-nums text-foreground'>
				{count}
			</span>
		</span>
	)
}
