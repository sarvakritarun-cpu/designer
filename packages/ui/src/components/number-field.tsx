import type { ComponentProps, ReactNode } from 'react'
import { createContext, useContext, useId } from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { NumberField as NumberFieldPrimitive } from '@base-ui/react/number-field'
import { cn } from '../lib/cn'
import { Label } from './label'

type NumberFieldSize = 'sm' | 'default' | 'lg'

const NumberFieldContext = createContext<{
	fieldId: string
	size: NumberFieldSize
} | null>(null)

const numberFieldGroupVariants = cva(
	'relative flex w-full items-stretch overflow-hidden rounded-lg bg-field-control shadow-ring-input transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 data-invalid:border-destructive data-invalid:ring-[3px] data-invalid:ring-destructive/20',
	{
		variants: {
			size: {
				sm: 'h-7',
				default: 'h-8',
				lg: 'h-9'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

const numberFieldButtonVariants = cva(
	'relative flex shrink-0 cursor-pointer items-center justify-center text-muted-foreground-icon transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted disabled:pointer-events-none disabled:opacity-50 pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 [&_svg]:pointer-events-none [&_svg]:shrink-0',
	{
		variants: {
			size: {
				sm: 'px-1.5 [&_svg]:size-3',
				default: 'px-2 [&_svg]:size-3.5',
				lg: 'px-2.5 [&_svg]:size-3.5'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

const numberFieldInputVariants = cva(
	'text-foreground min-w-0 flex-1 bg-transparent text-center text-sm leading-[18px] tabular-nums outline-none select-text',
	{
		variants: {
			size: {
				sm: 'px-1.5 py-0.5',
				default: 'px-2 py-1',
				lg: 'px-2.5 py-1.5'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

type NumberFieldProps = NumberFieldPrimitive.Root.Props &
	VariantProps<typeof numberFieldGroupVariants>

function NumberField({ id, className, size = 'default', ...props }: NumberFieldProps) {
	const generatedId = useId()
	const fieldId = id ?? generatedId
	const sizeValue = size ?? 'default'

	return (
		<NumberFieldContext.Provider value={{ fieldId, size: sizeValue }}>
			<NumberFieldPrimitive.Root
				id={fieldId}
				data-slot='number-field'
				data-size={sizeValue}
				className={cn('w-full', className)}
				{...props}
			/>
		</NumberFieldContext.Provider>
	)
}

function NumberFieldGroup({
	className,
	size: sizeProp,
	...props
}: NumberFieldPrimitive.Group.Props &
	Partial<VariantProps<typeof numberFieldGroupVariants>>) {
	const context = useContext(NumberFieldContext)
	if (!context) throw new Error('NumberFieldGroup must be used within NumberField')
	const size = sizeProp ?? context.size

	return (
		<NumberFieldPrimitive.Group
			data-slot='number-field-group'
			className={cn(numberFieldGroupVariants({ size }), className)}
			{...props}
		/>
	)
}

function NumberFieldDecrement({
	className,
	size: sizeProp,
	children,
	...props
}: NumberFieldPrimitive.Decrement.Props &
	Partial<VariantProps<typeof numberFieldButtonVariants>> & {
		children?: ReactNode
	}) {
	const context = useContext(NumberFieldContext)
	if (!context) throw new Error('NumberFieldDecrement must be used within NumberField')
	const size = sizeProp ?? context.size

	return (
		<NumberFieldPrimitive.Decrement
			type='button'
			data-slot='number-field-decrement'
			className={cn(
				numberFieldButtonVariants({ size }),
				'border-e border-border-soft',
				className
			)}
			{...props}>
			{children ?? <MinusIcon aria-hidden />}
		</NumberFieldPrimitive.Decrement>
	)
}

function NumberFieldIncrement({
	className,
	size: sizeProp,
	children,
	...props
}: NumberFieldPrimitive.Increment.Props &
	Partial<VariantProps<typeof numberFieldButtonVariants>> & {
		children?: ReactNode
	}) {
	const context = useContext(NumberFieldContext)
	if (!context) throw new Error('NumberFieldIncrement must be used within NumberField')
	const size = sizeProp ?? context.size

	return (
		<NumberFieldPrimitive.Increment
			type='button'
			data-slot='number-field-increment'
			className={cn(
				numberFieldButtonVariants({ size }),
				'border-s border-border-soft',
				className
			)}
			{...props}>
			{children ?? <PlusIcon aria-hidden />}
		</NumberFieldPrimitive.Increment>
	)
}

function NumberFieldInput({
	className,
	size: sizeProp,
	...props
}: NumberFieldPrimitive.Input.Props &
	Partial<VariantProps<typeof numberFieldInputVariants>>) {
	const context = useContext(NumberFieldContext)
	if (!context) throw new Error('NumberFieldInput must be used within NumberField')
	const size = sizeProp ?? context.size

	return (
		<NumberFieldPrimitive.Input
			data-slot='number-field-input'
			className={cn(numberFieldInputVariants({ size }), className)}
			{...props}
		/>
	)
}

function NumberFieldScrubArea({
	className,
	label,
	...props
}: NumberFieldPrimitive.ScrubArea.Props & { label: string }) {
	const context = useContext(NumberFieldContext)
	if (!context) throw new Error('NumberFieldScrubArea must be used within NumberField')

	return (
		<NumberFieldPrimitive.ScrubArea
			data-slot='number-field-scrub-area'
			className={cn('flex cursor-ew-resize', className)}
			{...props}>
			<Label className='cursor-ew-resize' htmlFor={context.fieldId}>
				{label}
			</Label>
			<NumberFieldPrimitive.ScrubAreaCursor className='drop-shadow-[0_1px_1px_#0008]'>
				<CursorGrowIcon />
			</NumberFieldPrimitive.ScrubAreaCursor>
		</NumberFieldPrimitive.ScrubArea>
	)
}

function CursorGrowIcon(props: ComponentProps<'svg'>) {
	return (
		<svg
			fill='black'
			height='14'
			stroke='white'
			viewBox='0 0 26 14'
			width='26'
			aria-hidden
			{...props}>
			<path d='M19.5 5.5 6.5 5.52V2L1 7l5.5 5V8.5h13V12L25 7l-5.5-5v3.5Z' />
		</svg>
	)
}

export {
	NumberField,
	NumberFieldDecrement,
	NumberFieldGroup,
	NumberFieldIncrement,
	NumberFieldInput,
	NumberFieldScrubArea,
	numberFieldButtonVariants,
	numberFieldGroupVariants,
	numberFieldInputVariants
}
