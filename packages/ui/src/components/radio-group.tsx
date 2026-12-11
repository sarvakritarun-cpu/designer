import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Radio as RadioPrimitive } from '@base-ui/react/radio'
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group'
import { cn } from '../lib/cn'

const radioGroupFieldVariants = cva(
	'group/radio-field flex w-full cursor-pointer items-start gap-2 text-sm transition-[background-color,border-color,box-shadow] data-disabled:cursor-not-allowed data-disabled:opacity-50',
	{
		variants: {
			variant: {
				default: '',
				box: 'rounded-lg border border-border p-2.5 has-data-checked:border-ring has-data-checked:bg-primary/5 data-invalid:border-destructive data-invalid:bg-destructive/10 data-invalid:focus-within:ring-destructive/20 dark:data-invalid:bg-destructive/20 dark:data-invalid:focus-within:ring-destructive/40'
			},
			controlPlacement: {
				start: '',
				end: 'flex-row-reverse justify-between'
			}
		},
		defaultVariants: {
			variant: 'default',
			controlPlacement: 'start'
		}
	}
)

type RadioGroupFieldProps = Omit<RadioPrimitive.Root.Props, 'children'> &
	VariantProps<typeof radioGroupFieldVariants> & {
		label: React.ReactNode
		description?: React.ReactNode
		invalid?: boolean
		fieldClassName?: string
		contentClassName?: string
	}

type RadioGroupItemProps = RadioPrimitive.Root.Props & {
	invalid?: boolean
}

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
	return (
		<RadioGroupPrimitive
			data-slot='radio-group'
			className={cn('grid w-full gap-2', className)}
			{...props}
		/>
	)
}

function RadioGroupItem({
	className,
	invalid,
	'aria-invalid': ariaInvalid,
	...props
}: RadioGroupItemProps) {
	const isInvalid = invalid || ariaInvalid === true || ariaInvalid === 'true'

	return (
		<RadioPrimitive.Root
			data-slot='radio-group-item'
			aria-invalid={isInvalid || undefined}
			className={cn(
				'group/radio-group-item peer relative flex aspect-square size-4 shrink-0 items-center justify-center rounded-full border border-input bg-background outline-none transition-[background-color,border-color,box-shadow] after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground',
				className
			)}
			{...props}>
			<RadioPrimitive.Indicator
				data-slot='radio-group-indicator'
				className='flex size-4 items-center justify-center'>
				<span className='size-2 rounded-full bg-primary-foreground' />
			</RadioPrimitive.Indicator>
		</RadioPrimitive.Root>
	)
}

function RadioGroupField({
	className,
	fieldClassName,
	contentClassName,
	label,
	description,
	variant,
	controlPlacement,
	disabled,
	invalid,
	'aria-invalid': ariaInvalid,
	'aria-labelledby': ariaLabelledby,
	'aria-describedby': ariaDescribedby,
	...props
}: RadioGroupFieldProps) {
	const isInvalid = invalid || ariaInvalid === true || ariaInvalid === 'true'
	const labelId = React.useId()
	const descriptionId = React.useId()

	return (
		<label
			data-slot='radio-group-field'
			data-disabled={disabled ? '' : undefined}
			data-invalid={isInvalid ? '' : undefined}
			className={cn(
				radioGroupFieldVariants({ variant, controlPlacement }),
				fieldClassName
			)}>
			<RadioGroupItem
				disabled={disabled}
				aria-invalid={isInvalid || undefined}
				aria-labelledby={ariaLabelledby ?? labelId}
				aria-describedby={ariaDescribedby ?? (description ? descriptionId : undefined)}
				className={className}
				{...props}
			/>
			<span
				className={cn('flex min-w-0 flex-1 flex-col gap-1.5 pt-px', contentClassName)}>
				<span
					id={labelId}
					className='leading-none font-medium text-foreground group-data-invalid/radio-field:text-destructive'>
					{label}
				</span>
				{description ? (
					<span id={descriptionId} className='leading-[18px] text-muted-foreground'>
						{description}
					</span>
				) : null}
			</span>
		</label>
	)
}

export { RadioGroup, RadioGroupField, RadioGroupItem, radioGroupFieldVariants }
