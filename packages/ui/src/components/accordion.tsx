/**
 * Redesigned Accordion (Figma UI Refresh).
 *
 * Separate from `src/components/ui/accordion.tsx` because the refresh changes
 * icon (ChevronDown rotate-180 vs ChevronRight rotate-90), padding (py-2.5 vs
 * py-4), and adds Basic/Border variants — all breaking for the 9 existing
 * consumers that rely on the old look and `action` trigger layout.
 */
import React, { createContext, use } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion'
import { cn } from '../lib/cn'

type AccordionVariant = 'basic' | 'border'

const AccordionVariantContext = createContext<AccordionVariant>('basic')

function Accordion({
	variant = 'basic',
	className,
	...props
}: AccordionPrimitive.Root.Props & {
	variant?: AccordionVariant
}) {
	return (
		<AccordionVariantContext value={variant}>
			<AccordionPrimitive.Root
				data-slot='accordion'
				className={cn(
					variant === 'border' && 'overflow-hidden rounded-lg border',
					className
				)}
				{...props}
			/>
		</AccordionVariantContext>
	)
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
	const variant = use(AccordionVariantContext)

	return (
		<AccordionPrimitive.Item
			data-slot='accordion-item'
			className={cn(
				'border-b last:border-b-0',
				variant === 'border' && 'px-4',
				className
			)}
			{...props}
		/>
	)
}

function AccordionTrigger({
	className,
	triggerClassName,
	children,
	action,
	...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger> & {
	action?: React.ReactNode
	triggerClassName?: string
}) {
	return (
		<AccordionPrimitive.Header className='flex'>
			<AccordionPrimitive.Trigger
				data-slot='accordion-trigger'
				className={cn(
					'flex flex-1 cursor-pointer items-center justify-between gap-4 rounded-lg py-2.5 text-left text-sm font-medium text-foreground transition-colors outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&[data-panel-open]>svg]:rotate-180',
					className
				)}
				{...props}>
				<div
					className={cn(
						"flex min-w-0 flex-1 items-center gap-1.5 [&>svg:not([class*='size-'])]:size-3.5",
						triggerClassName
					)}>
					{children}
					{action}
				</div>
				<ChevronDownIcon className='pointer-events-none size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast)' />
			</AccordionPrimitive.Trigger>
		</AccordionPrimitive.Header>
	)
}

function AccordionContent({
	className,
	children,
	...props
}: AccordionPrimitive.Panel.Props) {
	return (
		<AccordionPrimitive.Panel
			data-slot='accordion-content'
			className='h-(--accordion-panel-height) overflow-hidden text-sm transition-[height] duration-(--duration-fast) ease-out data-ending-style:h-0 data-starting-style:h-0'
			{...props}>
			<div className={cn('pb-2.5 text-sm font-normal', className)}>{children}</div>
		</AccordionPrimitive.Panel>
	)
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger }
