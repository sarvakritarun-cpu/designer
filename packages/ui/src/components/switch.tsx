/**
 * Redesigned Switch (Figma UI Refresh).
 *
 * Separate from `src/components/ui/switch.tsx` because the refresh adds
 * field-label composition, box styling, end placement, invalid treatment, and
 * different track/thumb dimensions. Existing switch consumers keep their
 * compact control-only behavior until they opt in.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Switch as SwitchPrimitive } from '@base-ui/react/switch'
import { cn } from '../lib/cn'

const switchRootVariants = cva(
	'group/switch relative inline-flex shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input p-0.5 outline-none transition-[background-color,border-color,box-shadow,opacity] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-checked:bg-primary data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
	{
		variants: {
			size: {
				default: 'h-5 w-8',
				sm: 'h-4 w-6'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

const switchThumbVariants = cva(
	'pointer-events-none block origin-left rounded-full bg-background shadow-sm transition-[translate,scale,transform-origin] duration-(--duration-quick) ease-smooth-out group-hover/switch:scale-x-110 group-active/switch:scale-x-125 group-active/switch:duration-(--duration-fast) group-active/switch:ease-in-out data-checked:origin-right',
	{
		variants: {
			size: {
				default: 'size-4 data-checked:translate-x-3',
				sm: 'size-3 data-checked:translate-x-2'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

type SwitchSize = NonNullable<VariantProps<typeof switchRootVariants>['size']>

type SwitchProps = SwitchPrimitive.Root.Props & VariantProps<typeof switchRootVariants>

function Switch({ className, size = 'default', ...props }: SwitchProps) {
	return (
		<SwitchPrimitive.Root
			data-slot='switch'
			className={cn(switchRootVariants({ size }), className)}
			{...props}>
			<SwitchPrimitive.Thumb
				data-slot='switch-thumb'
				className={switchThumbVariants({ size })}
			/>
		</SwitchPrimitive.Root>
	)
}

type SwitchFieldProps = Omit<SwitchProps, 'children'> & {
	controlPlacement?: 'start' | 'end'
	description?: React.ReactNode
	label?: React.ReactNode
	showDescription?: boolean
	showLabel?: boolean
	type?: 'default' | 'box'
}

function SwitchField({
	className,
	controlPlacement = 'start',
	description = 'This is a switch description.',
	label = 'Switch Text',
	showDescription = true,
	showLabel = true,
	size = 'default',
	type = 'default',
	disabled,
	'aria-invalid': ariaInvalid,
	...props
}: SwitchFieldProps) {
	const isEnd = controlPlacement === 'end'
	const isBox = type === 'box'
	const labelId = React.useId()
	const descriptionId = React.useId()

	const switchControl = (
		<Switch
			size={size}
			disabled={disabled}
			aria-invalid={ariaInvalid}
			aria-labelledby={showLabel ? labelId : undefined}
			aria-describedby={showDescription ? descriptionId : undefined}
			{...props}
		/>
	)

	return (
		<label
			data-slot='switch-field'
			data-type={type}
			data-control-placement={controlPlacement}
			className={cn(
				'flex cursor-pointer items-start gap-2',
				size === 'default' ? 'w-[312px]' : 'w-[304px]',
				isEnd && 'justify-between',
				isBox &&
					'w-[300px] rounded-lg border border-border bg-background p-2.5 data-[control-placement=end]:bg-primary/5 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:bg-destructive/10',
				disabled && 'pointer-events-none opacity-50',
				className
			)}>
			{!isEnd ? switchControl : null}
			{showLabel || showDescription ? (
				<span className='flex min-w-0 flex-1 flex-col gap-0.5'>
					{showLabel ? (
						<span
							id={labelId}
							className={cn(
								'text-left text-sm font-medium text-foreground',
								size === 'default' ? 'leading-[18px]' : 'leading-none',
								ariaInvalid && 'text-destructive'
							)}>
							{label}
						</span>
					) : null}
					{showDescription ? (
						<span
							id={descriptionId}
							className='text-left text-sm leading-[18px] font-normal text-muted-foreground'>
							{description}
						</span>
					) : null}
				</span>
			) : null}
			{isEnd ? switchControl : null}
		</label>
	)
}

function SwitchGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='switch-group'
			className={cn('flex w-80 flex-col items-start gap-4', className)}
			{...props}
		/>
	)
}

export { Switch, SwitchField, SwitchGroup, switchRootVariants, switchThumbVariants }
export type { SwitchFieldProps, SwitchProps, SwitchSize }
