import type { ComponentProps } from 'react'
import { Input } from './input'

interface TimeInputProps extends Omit<
	ComponentProps<typeof Input>,
	'type' | 'variant' | 'step' | 'value' | 'onChange'
> {
	value: string
	onChange: (next: string) => void
	step?: 'seconds' | 'minutes'
}

export function TimeInput({
	value,
	onChange,
	step = 'seconds',
	...props
}: TimeInputProps) {
	return (
		<Input
			type='time'
			variant='time'
			step={step === 'seconds' ? '1' : '60'}
			value={value}
			onChange={(e) => onChange(e.target.value)}
			{...props}
		/>
	)
}
