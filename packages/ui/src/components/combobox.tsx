import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import { cn } from '../lib/cn'
import { Badge } from './badge'
import { Button } from './button'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from './input-group'

const ComboboxFieldContext =
	React.createContext<React.RefObject<HTMLDivElement | null> | null>(null)

function Combobox(props: React.ComponentProps<typeof ComboboxPrimitive.Root>) {
	const fieldRef = React.useRef<HTMLDivElement | null>(null)

	return (
		<ComboboxFieldContext.Provider value={fieldRef}>
			<ComboboxPrimitive.Root {...props} />
		</ComboboxFieldContext.Provider>
	)
}

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
	return <ComboboxPrimitive.Value data-slot='combobox-value' {...props} />
}

const comboboxTriggerVariants = cva("[&_svg:not([class*='size-'])]:size-3.5", {
	variants: {
		/* `field` is the surface `SelectTrigger` wears: a control that opens a list and
		   shows the chosen value reads as a field, not as a button. */
		variant: {
			default: '',
			field:
				'flex h-8 w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg bg-field-control px-2.5 text-sm leading-[18px] shadow-ring-input transition-[color,box-shadow] outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50'
		}
	},
	defaultVariants: {
		variant: 'default'
	}
})

function ComboboxTrigger({
	className,
	children,
	showChevron = true,
	variant,
	...props
}: ComboboxPrimitive.Trigger.Props &
	VariantProps<typeof comboboxTriggerVariants> & { showChevron?: boolean }) {
	return (
		<ComboboxPrimitive.Trigger
			data-slot='combobox-trigger'
			className={cn(comboboxTriggerVariants({ variant }), className)}
			{...props}>
			{children}
			{showChevron ? (
				<ChevronDownIcon
					aria-hidden
					className='pointer-events-none shrink-0 text-muted-foreground-icon'
				/>
			) : null}
		</ComboboxPrimitive.Trigger>
	)
}

function ComboboxInput({
	children,
	className,
	disabled = false,
	groupRef,
	showClear = false,
	showTrigger = true,
	size,
	...props
}: Omit<ComboboxPrimitive.Input.Props, 'className' | 'size'> & {
	className?: string
	groupRef?: React.Ref<HTMLDivElement>
	showClear?: boolean
	showTrigger?: boolean
	size?: React.ComponentProps<typeof InputGroup>['size']
}) {
	const fieldRef = React.useContext(ComboboxFieldContext)
	// A search box inside the popup is also a ComboboxInput; if it registered, the
	// popup would anchor to itself.
	const registerField = React.useCallback(
		(node: HTMLDivElement | null) => {
			if (showTrigger && fieldRef) fieldRef.current = node
		},
		[fieldRef, showTrigger]
	)

	return (
		<InputGroup ref={groupRef ?? registerField} className={className} size={size}>
			<ComboboxPrimitive.Input
				data-slot='combobox-input'
				render={<InputGroupInput disabled={disabled} />}
				{...props}
			/>
			{showTrigger || showClear ? (
				<InputGroupAddon align='inline-end'>
					{showTrigger ? (
						// The chevron is the button's child, not the trigger's: `Button` is the
						// outer element here and always injects a spinner slot, so its children
						// replace whatever the rendered trigger supplies.
						<InputGroupButton
							variant='ghost'
							size='icon-xs'
							render={<ComboboxTrigger showChevron={false} />}
							className='group-has-data-[slot=combobox-clear]/input-group:hidden'
							disabled={disabled}>
							<ChevronDownIcon
								aria-hidden
								className='pointer-events-none shrink-0 text-muted-foreground-icon'
							/>
						</InputGroupButton>
					) : null}
					{showClear ? <ComboboxClear disabled={disabled} /> : null}
				</InputGroupAddon>
			) : null}
			{children}
		</InputGroup>
	)
}

function ComboboxChips({
	className,
	...props
}: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> &
	ComboboxPrimitive.Chips.Props) {
	const fieldRef = React.useContext(ComboboxFieldContext)
	const registerField = React.useCallback(
		(node: HTMLDivElement | null) => {
			if (fieldRef) fieldRef.current = node
		},
		[fieldRef]
	)

	return (
		<ComboboxPrimitive.Chips
			ref={registerField}
			data-slot='combobox-chips'
			className={cn(
				// The field surface `InputGroup` wears: one `shadow-ring-input` edge on
				// `bg-field-control`, not upstream's border plus fill.
				'flex min-h-8 w-full flex-wrap items-center gap-1 rounded-lg bg-field-control px-2.5 py-1 text-sm leading-[18px] shadow-ring-input transition-[color,box-shadow] outline-none',
				'has-[[data-slot=combobox-chips-input]:focus-visible]:ring-[3px] has-[[data-slot=combobox-chips-input]:focus-visible]:ring-ring/50',
				'has-[[aria-invalid=true]]:ring-[3px] has-[[aria-invalid=true]]:ring-destructive/20 dark:has-[[aria-invalid=true]]:ring-destructive/40',
				'has-data-[slot=combobox-chip]:px-1',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxChip({
	className,
	children,
	removeLabel,
	showRemove = true,
	...props
}: ComboboxPrimitive.Chip.Props & {
	/** Base UI's remove control ships no accessible name; give it one. */
	removeLabel?: string
	showRemove?: boolean
}) {
	return (
		<ComboboxPrimitive.Chip
			data-slot='combobox-chip'
			render={<Badge variant='secondary' />}
			className={cn(
				'h-5 max-w-40 gap-1 px-2 has-disabled:pointer-events-none has-disabled:opacity-50 has-data-[slot=combobox-chip-remove]:pr-0.5',
				className
			)}
			{...props}>
			{children}
			{showRemove ? (
				<ComboboxPrimitive.ChipRemove
					render={<Button variant='ghost' size='icon-2xs' />}
					aria-label={removeLabel}
					className='-ml-1 opacity-50 hover:opacity-100'
					data-slot='combobox-chip-remove'>
					<XIcon aria-hidden className='pointer-events-none' />
				</ComboboxPrimitive.ChipRemove>
			) : null}
		</ComboboxPrimitive.Chip>
	)
}

function ComboboxChipsInput({ className, ...props }: ComboboxPrimitive.Input.Props) {
	return (
		<ComboboxPrimitive.Input
			data-slot='combobox-chips-input'
			className={cn('min-w-16 flex-1 bg-transparent outline-none', className)}
			{...props}
		/>
	)
}

function ComboboxClear({ className, ...props }: ComboboxPrimitive.Clear.Props) {
	return (
		<ComboboxPrimitive.Clear
			data-slot='combobox-clear'
			render={<InputGroupButton variant='ghost' size='icon-xs' />}
			className={className}
			{...props}>
			<XIcon aria-hidden />
		</ComboboxPrimitive.Clear>
	)
}

function ComboboxPortal({ ...props }: ComboboxPrimitive.Portal.Props) {
	return <ComboboxPrimitive.Portal data-slot='combobox-portal' {...props} />
}

function ComboboxContent({
	align = 'start',
	alignOffset = 0,
	anchor,
	className,
	collisionAvoidance,
	collisionBoundary,
	collisionPadding,
	portalContainer,
	side = 'bottom',
	sideOffset = 6,
	...props
}: ComboboxPrimitive.Popup.Props &
	Pick<
		ComboboxPrimitive.Positioner.Props,
		| 'align'
		| 'alignOffset'
		| 'anchor'
		| 'collisionAvoidance'
		| 'collisionBoundary'
		| 'collisionPadding'
		| 'side'
		| 'sideOffset'
	> & {
		portalContainer?: ComboboxPrimitive.Portal.Props['container']
	}) {
	const fieldRef = React.useContext(ComboboxFieldContext)
	// Only when a field registered — otherwise Base UI's trigger default applies.
	const resolvedAnchor = anchor ?? (fieldRef?.current ? fieldRef : undefined)

	return (
		<ComboboxPrimitive.Portal container={portalContainer}>
			<ComboboxPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				anchor={resolvedAnchor}
				className='isolate z-[100] outline-none'
				collisionAvoidance={collisionAvoidance}
				collisionBoundary={collisionBoundary}
				collisionPadding={collisionPadding}
				side={side}
				sideOffset={sideOffset}>
				<ComboboxPrimitive.Popup
					data-slot='combobox-content'
					data-overlay='true'
					className={cn(
						// `--available-height` alone is not a cap: anchored near the top of a
						// tall page it resolves to most of the viewport. The fixed bound is
						// what stops a long list running to the bottom of the window.
						'group/combobox-content relative isolate z-[100] flex max-h-[min(20rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-ring-md duration-(--duration-quick) outline-none',
						'data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
						'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
						// A search field inside the popup is chrome, so it reads at CommandInput's
						// weight rather than as a standalone control on its own surface.
						'*:data-[slot=input-group]:m-1 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-8 *:data-[slot=input-group]:w-auto *:data-[slot=input-group]:border *:data-[slot=input-group]:border-input/30 *:data-[slot=input-group]:bg-input/30 *:data-[slot=input-group]:shadow-none',
						className
					)}
					{...props}
				/>
			</ComboboxPrimitive.Positioner>
		</ComboboxPrimitive.Portal>
	)
}

// `scrollable={false}` hands the scroll container to the content: a virtualized
// list has to measure its own viewport, which it cannot do when the scroller is
// this element.
function ComboboxList({
	className,
	scrollable = true,
	...props
}: ComboboxPrimitive.List.Props & { scrollable?: boolean }) {
	return (
		<ComboboxPrimitive.List
			data-slot='combobox-list'
			className={cn(
				'no-scrollbar scroll-py-1 p-1 outline-none data-empty:p-0',
				scrollable
					? 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain'
					: 'max-h-none overflow-visible',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
	return <ComboboxPrimitive.Collection data-slot='combobox-collection' {...props} />
}

function ComboboxItem({ children, className, ...props }: ComboboxPrimitive.Item.Props) {
	return (
		<ComboboxPrimitive.Item
			data-slot='combobox-item'
			className={cn(
				'group/combobox-item relative flex w-full cursor-default items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-1 text-sm leading-[18px] text-popover-foreground outline-hidden select-none',
				'data-highlighted:bg-accent data-highlighted:text-accent-foreground',
				'data-disabled:pointer-events-none data-disabled:opacity-50 data-selected:pr-8',
				"[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [&_svg:not([class*=text-])]:text-muted-foreground-icon",
				className
			)}
			{...props}>
			{children}
			<ComboboxPrimitive.ItemIndicator
				render={
					<span className='pointer-events-none absolute top-1/2 right-2 flex size-3.5 -translate-y-1/2 items-center justify-center' />
				}>
				<CheckIcon aria-hidden />
			</ComboboxPrimitive.ItemIndicator>
		</ComboboxPrimitive.Item>
	)
}

function ComboboxGroup({ ...props }: ComboboxPrimitive.Group.Props) {
	return <ComboboxPrimitive.Group data-slot='combobox-group' {...props} />
}

function ComboboxGroupLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props) {
	return (
		<ComboboxPrimitive.GroupLabel
			data-slot='combobox-group-label'
			className={cn(
				'flex w-full items-center px-1.5 py-1 text-xs leading-4 font-medium text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
	return (
		<ComboboxPrimitive.Empty
			data-slot='combobox-empty'
			className={cn(
				'px-1.5 py-4 text-center text-sm leading-[18px] text-muted-foreground empty:m-0 empty:p-0',
				className
			)}
			{...props}
		/>
	)
}

function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props) {
	return (
		<ComboboxPrimitive.Separator
			data-slot='combobox-separator'
			className={cn('-mx-1 my-1 h-px bg-border', className)}
			{...props}
		/>
	)
}

export {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxClear,
	ComboboxCollection,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxGroupLabel,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxPortal,
	ComboboxSeparator,
	ComboboxTrigger,
	ComboboxValue
}
