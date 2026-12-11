import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Command as CommandPrimitive } from 'cmdk'
import { CheckIcon, SearchIcon } from 'lucide-react'
import { cn } from '../lib/cn'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle
} from './dialog'

/*
 * `flat` is for a combobox body inside a `PopoverContent`, which already supplies
 * the edge and background. `frame` is the standalone palette, which owns its own.
 * Exported for listbox surfaces that can't mount cmdk (composer pickers driven by
 * aria-activedescendant) so they share these classes rather than restating them.
 */
const commandSurfaceVariants = cva('flex flex-col overflow-hidden', {
	variants: {
		surface: {
			flat: 'p-1',
			frame:
				'rounded-[10px] border border-border bg-card-muted p-1 text-popover-foreground shadow-lg'
		}
	},
	defaultVariants: {
		surface: 'flat'
	}
})

type CommandSurface = NonNullable<VariantProps<typeof commandSurfaceVariants>['surface']>

const commandSurfaceClassName = commandSurfaceVariants({ surface: 'frame' })

const commandListVariants = cva(
	'no-scrollbar scroll-py-1 overflow-x-hidden overflow-y-auto p-1 outline-none',
	{
		variants: {
			surface: {
				flat: '',
				frame: 'rounded-lg bg-card shadow-ring-input'
			}
		},
		defaultVariants: {
			surface: 'flat'
		}
	}
)

const commandListClassName = commandListVariants({ surface: 'frame' })

const commandItemVariants = cva(
	/*
	 * `data-[selected=true]` must match by VALUE: cmdk stamps
	 * `data-selected="false"` on every inactive item, so the presence form
	 * (`data-[selected]`) lights the whole list.
	 */
	"group/command-item relative flex cursor-default items-center gap-2 rounded px-2 py-1.5 text-sm leading-[18px] text-foreground outline-none select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:text-muted-foreground data-[disabled=true]:opacity-50 data-[selected=true]:bg-accent data-[selected=true]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			size: {
				default: 'h-[30px]',
				tall: 'min-h-10'
			},
			/*
			 * cmdk syncs `data-selected` on mousemove, so its own items need no hover
			 * rule. Listboxes driven by external state (composer pickers, where focus
			 * stays in a textarea) update selection through React and need the hover
			 * fill declared explicitly.
			 */
			hoverable: {
				true: 'hover:bg-accent data-[disabled=true]:hover:bg-transparent'
			}
		},
		defaultVariants: {
			size: 'default'
		}
	}
)

type CommandItemVariants = VariantProps<typeof commandItemVariants>

const CommandSurfaceContext = React.createContext<CommandSurface>('flat')

function Command({
	className,
	surface = 'flat',
	...props
}: React.ComponentProps<typeof CommandPrimitive> & { surface?: CommandSurface }) {
	return (
		<CommandSurfaceContext.Provider value={surface}>
			<CommandPrimitive
				data-slot='command'
				data-surface={surface}
				className={cn('size-full', commandSurfaceVariants({ surface }), className)}
				{...props}
			/>
		</CommandSurfaceContext.Provider>
	)
}

function CommandDialog({
	title = 'Command Palette',
	description = 'Type a command or search',
	children,
	className,
	showCloseButton = false,
	...props
}: Omit<React.ComponentProps<typeof Dialog>, 'children'> & {
	title?: string
	description?: string
	className?: string
	showCloseButton?: boolean
	children: React.ReactNode
}) {
	return (
		<Dialog {...props}>
			<DialogHeader className='sr-only'>
				<DialogTitle>{title}</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			<DialogContent
				className={cn(
					'top-1/3 w-full max-w-[384px] translate-y-0 overflow-visible border-0 bg-transparent p-0 shadow-none',
					className
				)}
				showCloseButton={showCloseButton}>
				{children}
			</DialogContent>
		</Dialog>
	)
}

function CommandInput({
	action,
	className,
	inputGroupClassName,
	inputWrapperClassName,
	inputSvgClassName,
	kbd,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & {
	/** Trailing control inside the field, in the input group's end slot. */
	action?: React.ReactNode
	inputGroupClassName?: string
	inputWrapperClassName?: string
	inputSvgClassName?: string
	kbd?: string | string[]
}) {
	return (
		<div
			data-slot='command-input-wrapper'
			className={cn('p-1 pb-0', inputWrapperClassName)}>
			<div
				data-slot='command-input-group'
				className={cn(
					'flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border border-input/30 bg-input/30 px-2',
					inputGroupClassName
				)}>
				<SearchIcon
					aria-hidden
					className={cn('size-3.5 shrink-0 text-muted-foreground', inputSvgClassName)}
				/>
				<CommandPrimitive.Input
					data-slot='command-input'
					className={cn(
						'h-full min-w-0 flex-1 bg-transparent text-sm leading-[18px] text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
						className
					)}
					{...props}
				/>
				{kbd ? (
					<span
						data-slot='command-kbd-group'
						className='ml-auto inline-flex shrink-0 items-center gap-1'>
						{Array.isArray(kbd) ? (
							kbd.map((key, index) => (
								<kbd
									key={`${key}-${index}`}
									data-slot='command-kbd'
									className='inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-muted px-1 font-sans text-xs leading-4 font-medium text-muted-foreground'>
									{key}
								</kbd>
							))
						) : (
							<kbd
								data-slot='command-kbd'
								className='inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border bg-muted px-1 font-sans text-xs leading-4 font-medium text-muted-foreground'>
								{kbd}
							</kbd>
						)}
					</span>
				) : null}
				{action ? (
					<span
						data-slot='command-input-action'
						className='-mr-1 ml-auto inline-flex shrink-0 items-center'>
						{action}
					</span>
				) : null}
			</div>
		</div>
	)
}

function CommandList({
	className,
	surface,
	...props
}: React.ComponentProps<typeof CommandPrimitive.List> & { surface?: CommandSurface }) {
	const inherited = React.useContext(CommandSurfaceContext)
	const resolved = surface ?? inherited

	return (
		<CommandPrimitive.List
			data-slot='command-list'
			className={cn(
				'max-h-[222px]',
				commandListVariants({ surface: resolved }),
				className
			)}
			{...props}
		/>
	)
}

function CommandEmpty({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
	return (
		<CommandPrimitive.Empty
			data-slot='command-empty'
			className={cn(
				'flex min-h-17 items-center justify-center px-3 py-6 text-center text-sm leading-[18px] text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandGroup({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
	return (
		<CommandPrimitive.Group
			data-slot='command-group'
			className={cn(
				'overflow-hidden text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:leading-4 [&_[cmdk-group-heading]]:font-normal [&_[cmdk-group-heading]]:text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandLabel({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='command-label'
			className={cn(
				'px-2 py-1.5 text-xs leading-4 font-normal text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandSeparator({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
	return (
		<CommandPrimitive.Separator
			data-slot='command-separator'
			className={cn('-mx-1 h-px w-auto bg-border', className)}
			{...props}
		/>
	)
}

function CommandItem({
	className,
	children,
	checked,
	size,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Item> & {
	checked?: boolean
	size?: CommandItemVariants['size']
}) {
	return (
		<CommandPrimitive.Item
			data-slot='command-item'
			data-checked={checked ? 'true' : undefined}
			className={cn(commandItemVariants({ size }), className)}
			{...props}>
			{children}
			<CheckIcon className='ml-auto hidden text-foreground group-data-[checked=true]/command-item:block group-has-data-[slot=command-shortcut]/command-item:hidden' />
		</CommandPrimitive.Item>
	)
}

function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='command-shortcut'
			className={cn(
				'ml-auto text-xs leading-4 text-muted-foreground group-data-[selected=true]/command-item:text-foreground',
				className
			)}
			{...props}
		/>
	)
}

export {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandLabel,
	CommandList,
	CommandSeparator,
	CommandShortcut,
	commandItemVariants,
	commandListClassName,
	commandSurfaceClassName
}
