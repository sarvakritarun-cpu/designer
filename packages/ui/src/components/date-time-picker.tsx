import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { CalendarIcon, ChevronDownIcon } from 'lucide-react'
import { cn } from '../lib/cn'
import { Button } from './button'
import { Calendar } from './calendar'
import { Field, FieldGroup, FieldLabel } from './field'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { TimeInput } from './time-input'

interface DatePickerProps {
	id?: string
	value: string
	onChange: (iso: string) => void
}

function DatePicker({ id, value, onChange }: DatePickerProps) {
	const [open, setOpen] = useState(false)
	const parsed = useMemo(() => {
		if (!value) return null
		const ts = Date.parse(value)
		return Number.isNaN(ts) ? null : new Date(ts)
	}, [value])

	const handleDateSelect = (date: Date | undefined) => {
		if (!date) return
		const next = new Date(date)
		if (parsed) {
			next.setHours(
				parsed.getHours(),
				parsed.getMinutes(),
				parsed.getSeconds(),
				parsed.getMilliseconds()
			)
		} else {
			next.setHours(0, 0, 0, 0)
		}
		onChange(next.toISOString())
		setOpen(false)
	}

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={<Button id={id} type='button' variant='picker' size='sm' />}>
				<CalendarIcon data-icon='inline-start' />
				<span
					className={cn(
						'min-w-0 flex-1 truncate text-left',
						!parsed && 'text-muted-foreground'
					)}>
					{parsed ? format(parsed, 'PPP') : 'Select date'}
				</span>
				<ChevronDownIcon data-icon='inline-end' />
			</PopoverTrigger>
			<PopoverContent className='w-auto overflow-hidden p-0' align='start'>
				<Calendar
					mode='single'
					selected={parsed ?? undefined}
					captionLayout='dropdown'
					defaultMonth={parsed ?? undefined}
					onSelect={handleDateSelect}
				/>
			</PopoverContent>
		</Popover>
	)
}

interface DateTimePickerProps {
	dateId: string
	dateLabel: string
	timeId: string
	timeLabel?: string
	value: string
	onChange: (iso: string) => void
}

function DateTimePicker({
	dateId,
	dateLabel,
	timeId,
	timeLabel = 'Time',
	value,
	onChange
}: DateTimePickerProps) {
	const parsed = useMemo(() => {
		if (!value) return null
		const timestamp = Date.parse(value)
		return Number.isNaN(timestamp) ? null : new Date(timestamp)
	}, [value])

	const handleTimeChange = (time: string) => {
		if (!parsed) return
		const [hours, minutes, seconds = 0] = time.split(':').map(Number)
		const next = new Date(parsed)
		next.setHours(hours, minutes, seconds, 0)
		onChange(next.toISOString())
	}

	return (
		<FieldGroup className='grid grid-cols-[minmax(0,1fr)_7rem] gap-3'>
			<Field>
				<FieldLabel htmlFor={dateId} variant='muted'>
					{dateLabel}
				</FieldLabel>
				<DatePicker id={dateId} value={value} onChange={onChange} />
			</Field>
			<Field>
				<FieldLabel htmlFor={timeId} variant='muted'>
					{timeLabel}
				</FieldLabel>
				<TimeInput
					id={timeId}
					disabled={!parsed}
					value={parsed ? format(parsed, 'HH:mm:ss') : ''}
					onChange={handleTimeChange}
				/>
			</Field>
		</FieldGroup>
	)
}

export { DatePicker, DateTimePicker }
