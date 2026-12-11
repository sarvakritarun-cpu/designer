import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../lib/cn'
import { StatusDot, type StatusDotStatus } from './status-dot'
import { Text } from './text'

/**
 * A label over an unbounded value: the stacked twin of `StatRow`.
 *
 * `StatRow` sits a compact figure beside its label. A URL, a header value, a
 * tag's content or a sentence would not fit there, so this row gives the value
 * the panel's full width and sets the label above it as a caption. The faces
 * follow the mono rule rather than the call site: a label that is a tag, header
 * or field name (`og:title`, `CSP`) takes `mono`; a value read character by
 * character takes `valueMono`, which is the `StatRowValue` face so codes match
 * across both rows. Everything else stays in the sans.
 *
 * One fact carries one signal. `status` draws the leading dot for a verdict the
 * value does not spell out (`noindex` judged against the page); when the value
 * is the verdict word itself (`Missing`, `Not set`) it takes `tone` instead and
 * no dot is drawn. The dot sits in a slot the height of the label's line box
 * and centres on the first line however far the value wraps.
 */

function FieldRowHead({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex w-full items-center justify-between gap-2', className)}
			{...props}
			data-slot='field-row-head'
		/>
	)
}

type FieldRowLabelProps = ComponentProps<typeof Text>

function FieldRowLabel(props: FieldRowLabelProps) {
	return (
		<Text
			as='div'
			variant='xs'
			tone='muted'
			truncate
			{...props}
			data-slot='field-row-label'
		/>
	)
}

type FieldRowValueProps = ComponentProps<typeof Text>

function FieldRowValue({ className, mono, ...props }: FieldRowValueProps) {
	if (mono) {
		return (
			<Text
				as='div'
				variant='xs'
				weight='medium'
				className={cn('w-full break-all whitespace-pre-wrap', className)}
				mono
				{...props}
				data-slot='field-row-value'
			/>
		)
	}

	return (
		<Text
			as='div'
			variant='sm'
			className={cn('w-full break-words', className)}
			{...props}
			data-slot='field-row-value'
		/>
	)
}

type FieldRowProps = Omit<ComponentProps<'div'>, 'children'> & {
	children?: ReactNode
	label?: ReactNode
	/** The label is a tag, header or field name, read character by character. */
	mono?: boolean
	status?: StatusDotStatus
	/** For a value that is itself the verdict word; never alongside `status`. */
	tone?: FieldRowValueProps['tone']
	/** Sits opposite the label on its line: a count, a badge, a copy button. */
	trailing?: ReactNode
	value?: ReactNode
	/** The value is a code rather than words. */
	valueMono?: boolean
}

function FieldRow({
	children,
	className,
	label,
	mono,
	status,
	tone,
	trailing,
	value,
	valueMono,
	...props
}: FieldRowProps) {
	return (
		<div
			className={cn('flex w-full items-start gap-2', className)}
			{...props}
			data-slot='field-row'>
			{status ? (
				<span className='flex h-4 shrink-0 items-center'>
					<StatusDot status={status} />
				</span>
			) : null}
			<div className='flex min-w-0 flex-1 flex-col gap-0.5'>
				{children ?? (
					<>
						<FieldRowHead>
							<FieldRowLabel mono={mono}>{label}</FieldRowLabel>
							{trailing ? (
								<span className='flex shrink-0 items-center gap-1.5'>{trailing}</span>
							) : null}
						</FieldRowHead>
						<FieldRowValue mono={valueMono} tone={tone}>
							{value}
						</FieldRowValue>
					</>
				)}
			</div>
		</div>
	)
}

export { FieldRow, FieldRowHead, FieldRowLabel, FieldRowValue }
export type { FieldRowLabelProps, FieldRowProps, FieldRowValueProps }
