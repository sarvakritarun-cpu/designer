import { format } from 'date-fns'
import { cn } from '../lib/cn'
import { Button } from './button'
import { Calendar } from './calendar'
import { Frame, FramePanel } from './frame'
import { ScrollArea } from './scroll-area'
import { Text } from './text'

type CaptureSeverity = 'destructive' | 'info' | 'warning'

const statusLabel = {
	caution: 'Warning',
	destructive: 'Critical',
	info: 'Notice',
	muted: 'Neutral',
	neutral: 'Neutral',
	success: 'Healthy',
	warning: 'Warning'
} as const
export interface CalendarCapture {
	date: Date
	changes: number
	severity: CaptureSeverity
}

export interface CaptureCalendarPatternProps {
	captures: CalendarCapture[]
	selected?: Date
	onSelect: (date: Date) => void
	onClear?: () => void
}

// Magnitude is heat, not size: a fixed circle stays concentric with the date
// number, and the tint deepens with the day's change count.
const HEAT_STEPS: Record<CaptureSeverity, [string, string, string]> = {
	destructive: ['bg-destructive/10', 'bg-destructive/20', 'bg-destructive/35'],
	warning: ['bg-warning/10', 'bg-warning/20', 'bg-warning/35'],
	info: ['bg-info/10', 'bg-info/20', 'bg-info/35']
}

function CaptureCalendarPattern({
	captures,
	selected,
	onSelect,
	onClear
}: CaptureCalendarPatternProps) {
	const captureForDay = (day: Date) =>
		captures.find((capture) => capture.date.toDateString() === day.toDateString())
	const maxChanges = Math.max(...captures.map((capture) => capture.changes), 1)
	const dayIndicator = (day: Date) => {
		const capture = captureForDay(day)
		if (!capture) return null

		const intensity = capture.changes / maxChanges
		const bucket = intensity >= 0.67 ? 2 : intensity >= 0.33 ? 1 : 0

		return (
			<span
				className={cn(
					'size-6 rounded-full',
					HEAT_STEPS[capture.severity][bucket],
					'group-data-[selected-single=true]/calendar-day:bg-primary-foreground/20'
				)}
			/>
		)
	}
	const dayDescription = (day: Date) => {
		const capture = captureForDay(day)
		return capture
			? `${statusLabel[capture.severity]} severity. ${capture.changes} changes`
			: undefined
	}
	const dayTooltip = (day: Date) => {
		const capture = captureForDay(day)
		if (!capture) return null

		return (
			<Text as='span' variant='xs' tone='inherit'>
				{statusLabel[capture.severity]} · {capture.changes} changes ·{' '}
				{format(capture.date, 'd MMM')}
			</Text>
		)
	}

	return (
		<Frame variant='ghost' spacing='xs'>
			<FramePanel flush>
				<div className='flex max-sm:flex-col'>
					{/* Inset keeps the last week row clear of the popover's rounded clip. */}
					<div className='p-2 max-sm:pb-0'>
						<Calendar
							mode='single'
							selected={selected}
							defaultMonth={selected ?? captures[0]?.date}
							disabled={(day) => !captureForDay(day)}
							dayDescription={dayDescription}
							dayIndicator={dayIndicator}
							dayTooltip={dayTooltip}
							onSelect={(date) => date && onSelect(date)}
						/>
					</div>
					<div className='relative w-full max-sm:h-36 sm:w-44'>
						<div className='absolute inset-0 p-2 max-sm:border-t max-sm:border-border-soft sm:border-s sm:border-border-soft'>
							<ScrollArea variant='unstyled' className='h-full'>
								<div className='flex flex-col gap-2'>
									<div className='flex h-7 shrink-0 items-center px-1'>
										<Text variant='sm' weight='medium'>
											Captures
										</Text>
									</div>
									<div className='grid gap-1 max-sm:grid-cols-2'>
										{captures.map((capture) => (
											<Button
												key={capture.date.toISOString()}
												size='xs'
												variant={
													selected?.toDateString() === capture.date.toDateString()
														? 'secondary'
														: 'ghost'
												}
												aria-label={`${format(capture.date, 'd MMM')} · ${statusLabel[capture.severity]} · ${capture.changes} changes`}
												onClick={() => onSelect(capture.date)}>
												<Text as='span' variant='xs'>
													{format(capture.date, 'd MMM')}
												</Text>
												<Text
													as='span'
													variant='xs'
													numeric
													tone='muted'
													className='ml-auto font-mono'>
													{capture.changes}
												</Text>
											</Button>
										))}
									</div>
									{selected && onClear ? (
										<Button size='xs' variant='ghost' onClick={onClear}>
											Clear comparison
										</Button>
									) : null}
								</div>
							</ScrollArea>
						</div>
					</div>
				</div>
			</FramePanel>
		</Frame>
	)
}

export { CaptureCalendarPattern }
