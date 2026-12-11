import * as React from 'react'
import { Command as CommandPrimitive } from 'cmdk'
import { CheckIcon, ChevronLeftIcon, SearchIcon } from 'lucide-react'
import { cn } from '../lib/cn'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogOverlay,
	DialogTitle
} from './dialog'
import { Kbd } from './kbd'
import { SkeletonBlock } from './skeleton'

type CommandPaletteProps = React.ComponentProps<typeof CommandPrimitive> & {
	variant?: 'default' | 'inline' | 'compact' | 'floating' | 'expanded' | 'subview'
}

type CommandPaletteDialogProps = Omit<React.ComponentProps<typeof Dialog>, 'children'> & {
	children: React.ReactNode
	className?: string
	description?: string
	title?: string
}

type CommandPaletteSearchProps = React.ComponentProps<'div'> & {
	children?: React.ReactNode
	kbd?: React.ReactNode
	onBack?: () => void
}

type CommandPaletteSearchInputProps = Omit<
	React.ComponentProps<typeof CommandPrimitive.Input>,
	'value' | 'onValueChange'
> & {
	onValueChange?: (value: string) => void
	value?: string
}

type CommandPaletteItemProps = React.ComponentProps<typeof CommandPrimitive.Item> & {
	checked?: boolean
}

type CommandPaletteHighlightProps = React.ComponentProps<'span'> & {
	query?: string
	text: string
}

function CommandPalette({
	className,
	variant = 'default',
	shouldFilter = true,
	...props
}: CommandPaletteProps) {
	return (
		<CommandPrimitive
			data-slot='command-palette'
			data-variant={variant}
			shouldFilter={shouldFilter}
			className={cn(
				'flex size-full flex-col overflow-hidden rounded-[10px] border border-border bg-card p-1 text-foreground shadow-lg',
				'data-[variant=compact]:max-w-[384px]',
				'data-[variant=default]:max-w-[640px]',
				'data-[variant=expanded]:max-w-[640px]',
				'data-[variant=floating]:max-w-[640px]',
				'data-[variant=subview]:max-w-[640px]',
				'data-[variant=inline]:max-w-none data-[variant=inline]:shadow-none',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteDialog({
	children,
	className,
	description = 'Type a command or search',
	title = 'Command Palette',
	...props
}: CommandPaletteDialogProps) {
	return (
		<Dialog {...props}>
			<DialogHeader className='sr-only'>
				<DialogTitle>{title}</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			<DialogContent
				showCloseButton={false}
				className={cn(
					'top-1/3 w-full max-w-[640px] translate-y-0 overflow-visible border-0 bg-transparent p-0 shadow-none',
					className
				)}>
				{children}
			</DialogContent>
		</Dialog>
	)
}

function CommandPaletteOverlay(props: React.ComponentProps<typeof DialogOverlay>) {
	return <DialogOverlay {...props} />
}

function CommandPaletteHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='command-palette-header'
			className={cn('flex w-full items-center gap-2 p-1 pb-0', className)}
			{...props}
		/>
	)
}

function CommandPaletteSearch({
	children,
	className,
	kbd,
	onBack,
	...props
}: CommandPaletteSearchProps) {
	return (
		<CommandPaletteHeader className={className} {...props}>
			<div
				data-slot='command-palette-search'
				className='flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1'>
				{onBack ? (
					<button
						type='button'
						aria-label='Go back'
						className='-ml-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50'
						onClick={onBack}>
						<ChevronLeftIcon aria-hidden className='size-3.5' />
					</button>
				) : (
					<CommandPaletteSearchIcon />
				)}
				{children ?? <CommandPaletteSearchInput />}
				{kbd ? <CommandPaletteShortcut>{kbd}</CommandPaletteShortcut> : null}
			</div>
		</CommandPaletteHeader>
	)
}

function CommandPaletteSearchIcon({
	className,
	...props
}: React.ComponentProps<typeof SearchIcon>) {
	return (
		<SearchIcon
			aria-hidden
			data-slot='command-palette-search-icon'
			className={cn('size-3.5 shrink-0 text-muted-foreground', className)}
			{...props}
		/>
	)
}

function CommandPaletteSearchInput({
	className,
	onKeyDown,
	onValueChange,
	placeholder = 'Type a command or search',
	value,
	...props
}: CommandPaletteSearchInputProps) {
	return (
		<CommandPrimitive.Input
			data-slot='command-palette-search-input'
			className={cn(
				'h-full min-w-0 flex-1 bg-transparent text-sm leading-[18px] text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
				className
			)}
			placeholder={placeholder}
			value={value}
			onKeyDown={onKeyDown}
			onValueChange={onValueChange}
			{...props}
		/>
	)
}

function CommandPaletteContent({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
	return (
		<CommandPrimitive.List
			data-slot='command-palette-content'
			className={cn(
				'no-scrollbar mt-1 max-h-[min(70vh,932px)] scroll-py-1 overflow-x-hidden overflow-y-auto rounded-lg border border-border-soft bg-card p-1 outline-none',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteBody(props: React.ComponentProps<typeof CommandPaletteContent>) {
	return <CommandPaletteContent {...props} />
}

function CommandPaletteGroup({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
	return (
		<CommandPrimitive.Group
			data-slot='command-palette-group'
			className={cn(
				'overflow-hidden text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:leading-4 [&_[cmdk-group-heading]]:font-normal [&_[cmdk-group-heading]]:text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteGroupHeading({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='command-palette-group-heading'
			className={cn(
				'px-2 py-1.5 text-xs leading-4 font-normal text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteItem({
	children,
	className,
	checked,
	...props
}: CommandPaletteItemProps) {
	return (
		<CommandPrimitive.Item
			data-slot='command-palette-item'
			data-checked={checked ? 'true' : undefined}
			className={cn(
				'group/command-palette-item relative flex h-8 cursor-default items-center gap-2 rounded px-2 py-1.5 text-sm leading-[18px] text-foreground outline-none select-none',
				'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected]:bg-accent data-[selected]:text-foreground',
				"[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}>
			{children}
			<CheckIcon className='ml-auto hidden text-foreground group-data-[checked=true]/command-palette-item:block group-has-data-[slot=command-palette-shortcut]/command-palette-item:hidden' />
		</CommandPrimitive.Item>
	)
}

function CommandPaletteItemIcon({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='command-palette-item-icon'
			className={cn(
				"flex size-3.5 shrink-0 items-center justify-center text-muted-foreground-icon [&_svg:not([class*='size-'])]:size-3.5",
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteItemContent({
	className,
	...props
}: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='command-palette-item-content'
			className={cn(
				'flex min-w-0 flex-1 items-baseline gap-2 overflow-hidden whitespace-nowrap',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteItemMeta({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='command-palette-item-meta'
			className={cn(
				'flex min-w-0 shrink items-center gap-1 truncate text-xs leading-4 text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteShortcut({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='command-palette-shortcut'
			className={cn(
				'ml-auto inline-flex shrink-0 items-center gap-1 text-xs leading-4 text-muted-foreground group-data-selected/command-palette-item:text-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteSeparator({
	className,
	...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
	return (
		<CommandPrimitive.Separator
			data-slot='command-palette-separator'
			className={cn('my-1 h-px bg-border', className)}
			{...props}
		/>
	)
}

function CommandPaletteEmptyState({
	className,
	children = 'No results found.',
	...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
	return (
		<CommandPrimitive.Empty
			data-slot='command-palette-empty-state'
			className={cn(
				'flex min-h-17 items-center justify-center px-3 py-6 text-center text-sm text-muted-foreground',
				className
			)}
			{...props}>
			{children}
		</CommandPrimitive.Empty>
	)
}

function CommandPaletteLoadingState({
	className,
	rows = 3,
	...props
}: React.ComponentProps<'div'> & {
	rows?: number
}) {
	return (
		<div
			data-slot='command-palette-loading-state'
			className={cn('p-0', className)}
			{...props}>
			{Array.from({ length: rows }).map((_, index) => (
				<div
					key={index}
					aria-hidden
					className='flex h-8 w-full items-center gap-2 rounded px-2 py-1.5'>
					<SkeletonBlock className='size-3.5 shrink-0 rounded-sm' />
					<SkeletonBlock size='xs' className='min-w-0 flex-1' />
					<SkeletonBlock size='xs' className='w-14 shrink-0' />
				</div>
			))}
		</div>
	)
}

function CommandPaletteFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='command-palette-footer'
			className={cn(
				'flex items-center justify-between gap-3 border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function CommandPaletteHighlight({
	className,
	query = '',
	text,
	...props
}: CommandPaletteHighlightProps) {
	const trimmedQuery = query.trim()

	if (!trimmedQuery) {
		return (
			<span className={className} {...props}>
				{text}
			</span>
		)
	}

	const matchIndex = text.toLowerCase().indexOf(trimmedQuery.toLowerCase())
	if (matchIndex === -1) {
		return (
			<span className={className} {...props}>
				{text}
			</span>
		)
	}

	const before = text.slice(0, matchIndex)
	const match = text.slice(matchIndex, matchIndex + trimmedQuery.length)
	const after = text.slice(matchIndex + trimmedQuery.length)

	return (
		<span className={className} {...props}>
			{before}
			<mark className='rounded-sm bg-muted px-0 text-foreground'>{match}</mark>
			{after}
		</span>
	)
}

function useCommandPaletteShortcut({
	enabled = true,
	onOpenChange,
	open
}: {
	enabled?: boolean
	onOpenChange: (open: boolean) => void
	open: boolean
}) {
	React.useEffect(() => {
		if (!enabled) return

		const handleKeyDown = (event: KeyboardEvent) => {
			const isCommandK =
				event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)
			if (!isCommandK) return

			event.preventDefault()
			onOpenChange(!open)
		}

		window.addEventListener('keydown', handleKeyDown)
		return () => window.removeEventListener('keydown', handleKeyDown)
	}, [enabled, onOpenChange, open])
}

export {
	CommandPalette,
	CommandPaletteBody,
	CommandPaletteContent,
	CommandPaletteDialog,
	CommandPaletteEmptyState,
	CommandPaletteFooter,
	CommandPaletteGroup,
	CommandPaletteGroupHeading,
	CommandPaletteHeader,
	CommandPaletteHighlight,
	CommandPaletteItem,
	CommandPaletteItemContent,
	CommandPaletteItemIcon,
	CommandPaletteItemMeta,
	CommandPaletteLoadingState,
	CommandPaletteOverlay,
	CommandPaletteSearch,
	CommandPaletteSearchIcon,
	CommandPaletteSearchInput,
	CommandPaletteSeparator,
	CommandPaletteShortcut,
	Kbd as CommandPaletteKbd,
	useCommandPaletteShortcut
}
