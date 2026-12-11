import * as React from 'react'
import { useMemo } from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { mergeProps } from '@base-ui/react/merge-props'
import { cn } from '../lib/cn'
import { Label } from './label'
import { Separator } from './separator'

type FieldContextValue = {
	descriptionId: string
	errorId: string
	hasDescription: boolean
	hasError: boolean
	invalid: boolean
	registerDescription: () => () => void
	registerError: () => () => void
}

const FieldContext = React.createContext<FieldContextValue | null>(null)

function useOptionalFieldContext() {
	return React.useContext(FieldContext)
}

function useFieldContext(component: string) {
	const context = useOptionalFieldContext()

	if (!context) {
		throw new Error(`${component} must be used within <Field>`)
	}

	return context
}

function FieldSet({ className, ...props }: React.ComponentProps<'fieldset'>) {
	return (
		<fieldset
			data-slot='field-set'
			className={cn(
				'flex flex-col gap-4 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
				className
			)}
			{...props}
		/>
	)
}

function FieldLegend({
	className,
	variant = 'legend',
	...props
}: React.ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) {
	return (
		<legend
			data-slot='field-legend'
			data-variant={variant}
			className={cn(
				'mb-3 font-medium data-[variant=label]:text-sm data-[variant=legend]:text-base',
				className
			)}
			{...props}
		/>
	)
}

function FieldGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='field-group'
			className={cn(
				'group/field-group @container/field-group flex w-full flex-col gap-5 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4',
				className
			)}
			{...props}
		/>
	)
}

const fieldVariants = cva(
	'group/field flex w-full gap-2 data-[invalid=true]:text-destructive',
	{
		variants: {
			orientation: {
				vertical: 'flex-col *:w-full [&>.sr-only]:w-auto',
				horizontal:
					'flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
				responsive:
					'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px'
			}
		},
		defaultVariants: {
			orientation: 'vertical'
		}
	}
)

function Field({
	className,
	orientation = 'vertical',
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof fieldVariants>) {
	const id = React.useId()
	const [descriptionCount, setDescriptionCount] = React.useState(0)
	const [errorCount, setErrorCount] = React.useState(0)
	const registerDescription = React.useCallback(() => {
		setDescriptionCount((count) => count + 1)
		return () => setDescriptionCount((count) => Math.max(0, count - 1))
	}, [])
	const registerError = React.useCallback(() => {
		setErrorCount((count) => count + 1)
		return () => setErrorCount((count) => Math.max(0, count - 1))
	}, [])
	const invalid =
		props['data-invalid' as keyof typeof props] === true ||
		props['data-invalid' as keyof typeof props] === 'true'
	const contextValue = React.useMemo<FieldContextValue>(
		() => ({
			descriptionId: `${id}-field-description`,
			errorId: `${id}-field-error`,
			hasDescription: descriptionCount > 0,
			hasError: errorCount > 0,
			invalid,
			registerDescription,
			registerError
		}),
		[descriptionCount, errorCount, id, invalid, registerDescription, registerError]
	)

	return (
		<FieldContext.Provider value={contextValue}>
			<div
				role='group'
				data-slot='field'
				data-orientation={orientation}
				className={cn(fieldVariants({ orientation }), className)}
				{...props}
			/>
		</FieldContext.Provider>
	)
}

function FieldControl({ children }: { children: React.ReactNode }) {
	const { descriptionId, errorId, hasDescription, hasError, invalid } =
		useFieldContext('FieldControl')
	const describedBy = [
		hasDescription ? descriptionId : null,
		invalid && hasError ? errorId : null
	]
		.filter(Boolean)
		.join(' ')

	const accessibilityProps = {
		...(describedBy ? { 'aria-describedby': describedBy } : null),
		...(invalid ? { 'aria-invalid': true } : null)
	}

	if (React.isValidElement(children)) {
		return React.cloneElement(
			children,
			mergeProps(children.props as Record<string, unknown>, accessibilityProps)
		)
	}

	return (
		<div data-slot='field-control' {...accessibilityProps}>
			{children}
		</div>
	)
}

function FieldContent({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='field-content'
			className={cn(
				'group/field-content flex flex-1 flex-col gap-0.5 leading-snug',
				className
			)}
			{...props}
		/>
	)
}

function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
	return (
		<Label
			data-slot='field-label'
			className={cn(
				'group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50 has-data-checked:border-primary/30 has-data-checked:bg-primary/5 has-[>[data-slot=field]]:rounded-lg has-[>[data-slot=field]]:border *:data-[slot=field]:p-2.5',
				'has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col',
				className
			)}
			{...props}
		/>
	)
}

function FieldTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='field-title'
			className={cn(
				'flex w-fit items-center gap-2 text-sm font-medium group-data-[disabled=true]/field:opacity-50',
				className
			)}
			{...props}
		/>
	)
}

function FieldDescription({ className, ...props }: React.ComponentProps<'p'>) {
	const context = useOptionalFieldContext()
	const registerDescription = context?.registerDescription
	const id = props.id ?? context?.descriptionId

	React.useEffect(() => {
		if (!registerDescription) {
			return
		}

		return registerDescription()
	}, [registerDescription])

	return (
		<p
			data-slot='field-description'
			id={id}
			className={cn(
				'text-left text-sm leading-normal font-normal text-muted-foreground group-has-data-horizontal/field:text-balance [[data-variant=legend]+&]:-mt-1.5',
				'last:mt-0 nth-last-2:-mt-1',
				'[&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
				className
			)}
			{...props}
		/>
	)
}

function FieldSeparator({
	children,
	className,
	...props
}: React.ComponentProps<'div'> & {
	children?: React.ReactNode
}) {
	return (
		<div
			data-slot='field-separator'
			data-content={!!children}
			className={cn(
				'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2',
				className
			)}
			{...props}>
			<Separator className='absolute inset-0 top-1/2' />
			{children ? (
				<span
					className='relative mx-auto block w-fit bg-background px-2 text-muted-foreground'
					data-slot='field-separator-content'>
					{children}
				</span>
			) : null}
		</div>
	)
}

function FieldError({
	className,
	children,
	errors,
	issues,
	...props
}: React.ComponentProps<'div'> & {
	errors?: Array<{ message?: string } | undefined>
	issues?: Array<{ message?: string } | undefined>
}) {
	const context = useOptionalFieldContext()
	const registerError = context?.registerError
	const id = props.id ?? context?.errorId
	const content = useMemo(() => {
		if (children) {
			return children
		}

		const messages = errors?.length ? errors : issues

		if (!messages?.length) {
			return null
		}

		const uniqueErrors = [
			...new Map(messages.map((error) => [error?.message, error])).values()
		]

		if (uniqueErrors.length === 1) {
			return uniqueErrors[0]?.message
		}

		return (
			<ul className='ml-4 flex list-disc flex-col gap-1'>
				{uniqueErrors.map((error, index) =>
					error?.message ? <li key={index}>{error.message}</li> : null
				)}
			</ul>
		)
	}, [children, errors, issues])

	React.useEffect(() => {
		if (!content || !registerError) {
			return
		}

		return registerError()
	}, [content, registerError])

	if (!content) {
		return null
	}

	return (
		<div
			role='alert'
			data-slot='field-error'
			id={id}
			className={cn('text-sm font-normal text-destructive', className)}
			{...props}>
			{content}
		</div>
	)
}

export {
	Field,
	FieldControl,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSeparator,
	FieldSet,
	FieldTitle
}
