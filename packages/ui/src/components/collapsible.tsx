/**
 * Redesigned Collapsible (Figma UI Refresh).
 *
 * Separate from `src/components/ui/collapsible.tsx` so existing sidebar and
 * editor consumers keep their current behavior while new screens can adopt the
 * refreshed trigger, header, and row composition incrementally.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { ChevronsUpDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Collapsible as CollapsiblePrimitive } from '@base-ui/react/collapsible'
import { motionPresets } from '../lib/animation'
import { cn } from '../lib/cn'

const CollapsibleContext = React.createContext(false)
export const useCollapsibleOpen = () => React.useContext(CollapsibleContext)

function Collapsible({
	open: controlledOpen,
	defaultOpen,
	onOpenChange,
	className,
	...props
}: CollapsiblePrimitive.Root.Props) {
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
	const isControlled = controlledOpen !== undefined
	const open = isControlled ? controlledOpen : uncontrolledOpen

	const handleOpenChange: CollapsiblePrimitive.Root.Props['onOpenChange'] = (
		value,
		details
	) => {
		if (!isControlled) setUncontrolledOpen(value)
		onOpenChange?.(value, details)
	}

	return (
		<CollapsibleContext.Provider value={open}>
			<CollapsiblePrimitive.Root
				data-slot='collapsible'
				open={open}
				onOpenChange={handleOpenChange}
				className={cn('flex flex-col', className)}
				{...props}
			/>
		</CollapsibleContext.Provider>
	)
}

function CollapsibleHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='collapsible-header'
			className={cn('flex h-8 items-center justify-between gap-2 px-4', className)}
			{...props}
		/>
	)
}

function CollapsibleTitle({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='collapsible-title'
			className={cn('text-sm leading-[18px] font-medium text-foreground', className)}
			{...props}
		/>
	)
}

const collapsibleTriggerVariants = cva(
	'cursor-pointer text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				// Standalone icon control: reads and behaves as a button.
				icon: 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition-[background-color,box-shadow,transform] hover:bg-muted active:scale-95 [&_svg]:size-4',
				// Section header: the whole row is the hit target, so it carries no
				// button costume — no fill, no radius, no press scale. Padding belongs
				// to the header/section it wraps.
				row: 'flex w-full items-center justify-between gap-2 p-0 text-left [&_svg]:size-3.5',
				// `row` that hugs its label instead of claiming the width, so sibling
				// chrome — a copy action, a badge — can sit beside the chevron rather
				// than being nested inside the trigger.
				inline: 'inline-flex min-w-0 items-center gap-1.5 p-0 text-left [&_svg]:size-3.5'
			}
		},
		defaultVariants: {
			variant: 'icon'
		}
	}
)

function CollapsibleTrigger({
	className,
	children,
	variant,
	...props
}: CollapsiblePrimitive.Trigger.Props & VariantProps<typeof collapsibleTriggerVariants>) {
	const open = useCollapsibleOpen()
	const ariaLabel = props['aria-label'] ?? (open ? 'Collapse' : 'Expand')

	return (
		<CollapsiblePrimitive.Trigger
			data-slot='collapsible-trigger'
			aria-label={ariaLabel}
			className={cn(collapsibleTriggerVariants({ variant }), className)}
			{...props}>
			{children ?? (variant === 'row' ? null : <ChevronsUpDown />)}
		</CollapsiblePrimitive.Trigger>
	)
}

type CollapsibleContentProps = CollapsiblePrimitive.Panel.Props & {
	innerClassName?: string
	spacing?: 'default' | 'none'
}

function CollapsibleContent({
	children,
	className,
	innerClassName,
	spacing = 'default',
	...props
}: CollapsibleContentProps) {
	const open = useCollapsibleOpen()

	return (
		<CollapsiblePrimitive.Panel
			data-slot='collapsible-content'
			keepMounted
			// Once the exit animation empties a closed panel, drop it so a parent's flex gap doesn't count it.
			className={cn(
				open ? 'overflow-visible' : 'overflow-hidden empty:hidden',
				className
			)}
			{...props}
			// eslint-disable-next-line @typescript-eslint/no-unused-vars
			render={({ hidden, ...panelProps }) => (
				<div {...panelProps}>
					<AnimatePresence initial={false}>
						{open && (
							<motion.div
								key='collapsible-panel'
								initial={motionPresets.collapse.hidden}
								animate={motionPresets.collapse.visible}
								exit={motionPresets.collapse.hidden}
								transition={motionPresets.collapse.transition}
								style={motionPresets.collapse.style}>
								<div
									className={cn(
										'flex flex-col gap-2',
										spacing === 'default' && 'pt-2',
										innerClassName
									)}>
									{children}
								</div>
							</motion.div>
						)}
					</AnimatePresence>
				</div>
			)}
		/>
	)
}

/**
 * Collapse state whose wrapper generates no layout box.
 *
 * `Collapsible`'s wrapper div breaks a parent that lays its children out
 * directly — inside a `Frame`, wrapped panels stop participating in its flex
 * gap and sizing. `display: contents` fixes that: the children lay out as if
 * the wrapper weren't there.
 *
 * It does NOT make them DOM siblings, so selector-based rules still can't see
 * across it — `Frame`'s `stacked` border merging
 * (`[data-slot=frame-panel]+[data-slot=frame-panel]`) needs the group to wrap
 * the whole `Frame`, not sit inside it. Group inside a Frame is for separated
 * panels; group outside for stacked ones.
 */
function CollapsibleGroup({
	children,
	defaultOpen,
	onOpenChange,
	open: controlledOpen
}: Pick<
	CollapsiblePrimitive.Root.Props,
	'children' | 'defaultOpen' | 'onOpenChange' | 'open'
>) {
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
	const isControlled = controlledOpen !== undefined
	const open = isControlled ? controlledOpen : uncontrolledOpen

	const handleOpenChange: CollapsiblePrimitive.Root.Props['onOpenChange'] = (
		value,
		details
	) => {
		if (!isControlled) setUncontrolledOpen(value)
		onOpenChange?.(value, details)
	}

	return (
		<CollapsibleContext.Provider value={open}>
			<CollapsiblePrimitive.Root
				data-slot='collapsible-group'
				open={open}
				onOpenChange={handleOpenChange}
				className='contents'>
				{children}
			</CollapsiblePrimitive.Root>
		</CollapsibleContext.Provider>
	)
}

function CollapsibleRow({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='collapsible-row'
			className={cn(
				'rounded-md border border-border bg-muted px-4 py-2 font-mono text-sm leading-[18px] text-foreground',
				className
			)}
			{...props}
		/>
	)
}

export {
	Collapsible,
	CollapsibleGroup,
	CollapsibleHeader,
	CollapsibleTitle,
	CollapsibleTrigger,
	CollapsibleContent,
	CollapsibleRow
}
