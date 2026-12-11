/**
 * Redesigned Checkbox (Figma UI Refresh).
 *
 * Separate from `src/components/ui/checkbox.tsx` because the refresh adds
 * field composition, box styling, end placement, and different state colors.
 * The legacy component stays untouched for current production consumers.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { motion } from 'motion/react'
import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox'
import { CheckboxGroup as CheckboxGroupPrimitive } from '@base-ui/react/checkbox-group'
import { cn } from '../lib/cn'

const checkboxVariants = cva(
	'peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input bg-muted text-default-foreground shadow-xs transition-[background-color,border-color,box-shadow,transform] outline-none after:absolute after:-inset-x-3 after:-inset-y-2',
	{
		variants: {
			invalid: {
				true: 'border-destructive',
				false: ''
			}
		},
		defaultVariants: {
			invalid: false
		}
	}
)

const checkboxFieldVariants = cva(
	'group/checkbox-field flex w-full items-start gap-2 text-sm transition-[background-color,border-color,box-shadow] data-disabled:cursor-not-allowed data-disabled:opacity-50',
	{
		variants: {
			variant: {
				default: '',
				box: 'rounded-lg border border-border bg-transparent p-2.5 has-data-checked:border-primary/7 has-data-checked:bg-primary/3 data-invalid:has-data-checked:border-destructive data-invalid:has-data-checked:bg-destructive/10'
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

type CheckboxProps = CheckboxPrimitive.Root.Props & {
	invalid?: boolean
}

function Checkbox({ className, invalid, ...props }: CheckboxProps) {
	const ariaInvalid = props['aria-invalid']
	const isInvalid = invalid || ariaInvalid === true || ariaInvalid === 'true'

	return (
		<CheckboxPrimitive.Root
			data-slot='checkbox'
			className={cn(
				checkboxVariants({ invalid: isInvalid }),
				'data-checked:border-default data-checked:bg-default',
				'data-indeterminate:border-default data-indeterminate:bg-default',
				'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
				'aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
				'data-disabled:cursor-not-allowed data-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50 active:scale-95 disabled:active:scale-100 data-disabled:active:scale-100',
				className
			)}
			{...props}>
			<CheckboxPrimitive.Indicator
				data-slot='checkbox-indicator'
				className='flex items-center justify-center text-current [&[data-indeterminate]>svg]:hidden [&[data-indeterminate]>span]:block'>
				<motion.svg
					viewBox='0 0 24 24'
					fill='none'
					stroke='currentColor'
					strokeWidth={3.5}
					strokeLinecap='round'
					strokeLinejoin='round'
					className='size-3.5'>
					<motion.path
						d='M20 6L9 17L4 12'
						initial={false}
						animate={{ pathLength: 1 }}
						transition={{ duration: 0, ease: 'linear' }}
					/>
				</motion.svg>
				<span className='hidden h-0.5 w-2 rounded-full bg-current' />
			</CheckboxPrimitive.Indicator>
		</CheckboxPrimitive.Root>
	)
}

type CheckboxFieldProps = Omit<CheckboxPrimitive.Root.Props, 'children' | 'className'> &
	VariantProps<typeof checkboxFieldVariants> & {
		label: React.ReactNode
		description?: React.ReactNode
		className?: string
		checkboxClassName?: string
		contentClassName?: string
	}

function CheckboxField({
	label,
	description,
	variant = 'default',
	controlPlacement = 'start',
	className,
	checkboxClassName,
	contentClassName,
	disabled,
	...props
}: CheckboxFieldProps) {
	const ariaInvalid = props['aria-invalid']
	const isInvalid = ariaInvalid === true || ariaInvalid === 'true'

	return (
		<label
			data-slot='checkbox-field'
			data-variant={variant}
			data-control-placement={controlPlacement}
			data-disabled={disabled ? '' : undefined}
			data-invalid={isInvalid ? '' : undefined}
			className={cn(checkboxFieldVariants({ variant, controlPlacement }), className)}>
			<Checkbox
				disabled={disabled}
				invalid={isInvalid}
				className={checkboxClassName}
				{...props}
			/>
			<span
				data-slot='checkbox-field-content'
				className={cn('flex min-w-0 flex-1 flex-col gap-1.5', contentClassName)}>
				<span
					data-slot='checkbox-field-label'
					className='leading-none font-medium text-foreground group-data-invalid/checkbox-field:text-destructive'>
					{label}
				</span>
				{description ? (
					<span
						data-slot='checkbox-field-description'
						className='text-muted-foreground leading-[18px]'>
						{description}
					</span>
				) : null}
			</span>
		</label>
	)
}

function CheckboxGroup({ className, ...props }: CheckboxGroupPrimitive.Props) {
	return (
		<CheckboxGroupPrimitive
			data-slot='checkbox-group'
			className={cn('flex flex-col gap-3', className)}
			{...props}
		/>
	)
}

export { Checkbox, CheckboxField, CheckboxGroup, checkboxVariants }
