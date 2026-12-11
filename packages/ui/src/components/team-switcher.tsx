import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { CheckIcon } from 'lucide-react'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '../lib/cn'
import { Separator } from './separator'
import { Text } from './text'

// Same surface as `DropdownMenuContent`: a menu is a layer, not a place, so its
// edge and shadow already separate it from the page. This used to paint a muted
// frame with an inset card on a `before:` pseudo-element — a second depth cue on
// something already floating, and a third inset for content to clear.
const teamSwitcherMenuVariants = cva([
	'relative isolate flex flex-col overflow-visible rounded-lg bg-popover p-1 text-popover-foreground shadow-ring-md outline-none'
])

const teamSwitcherItemVariants = cva(
	[
		'group/team-switcher-item relative flex w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md px-1.5 py-1 text-sm text-popover-foreground outline-none select-none',
		'transition-[background-color,color,box-shadow] duration-(--duration-quick)',
		'hover:bg-accent focus:bg-accent focus:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
		'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
		'data-[active=true]:bg-muted data-[checked=true]:pr-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=text-])]:text-muted-foreground-icon'
	],
	{
		variants: {
			variant: {
				default: '',
				destructive:
					'text-destructive hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive'
			},
			// Height comes from padding, as it does in the menu primitive — a min-height
			// makes a row's height depend on what happens to be inside it.
			density: {
				default: '',
				compact: 'py-0.5',
				comfortable: 'items-start py-1.5'
			}
		},
		defaultVariants: {
			variant: 'default',
			density: 'default'
		}
	}
)

// Every variant keeps the base 3.5 box: this column is shared with the menu
// primitive's own 3.5 icons, and a wider avatar offsets its row's label from
// theirs. `avatar-group` is the exception — overlapping avatars need the width.
const teamSwitcherItemMediaVariants = cva(
	"flex size-3.5 shrink-0 items-center justify-center text-muted-foreground-icon [&_svg:not([class*='size-'])]:size-3.5",
	{
		variants: {
			variant: {
				icon: '',
				team: 'overflow-visible rounded-sm [&_[data-slot=avatar-badge]]:border-background [&_[data-slot=avatar-fallback]]:rounded-sm [&_[data-slot=avatar-image]]:rounded-sm [&_[data-slot=avatar]]:size-3.5 [&_[data-slot=avatar]]:rounded-sm',
				account:
					'overflow-visible rounded-full [&_[data-slot=avatar]]:size-3.5 [&_[data-slot=avatar]]:rounded-full',
				'avatar-group':
					'w-8 justify-start [&_[data-slot=avatar-group]]:-space-x-2 [&_[data-slot=avatar]]:size-5'
			}
		},
		defaultVariants: {
			variant: 'icon'
		}
	}
)

type TeamSwitcherMenuProps = useRender.ComponentProps<'div'> &
	VariantProps<typeof teamSwitcherMenuVariants>

function TeamSwitcherMenu({ className, render, ...props }: TeamSwitcherMenuProps) {
	const mergedProps = mergeProps<'div'>(
		{
			className: cn(teamSwitcherMenuVariants(), className)
		},
		props
	)

	return useRender({
		defaultTagName: 'div',
		props: {
			...mergedProps,
			'data-overlay': 'true'
		},
		render,
		state: {
			slot: 'team-switcher-menu'
		}
	})
}

function TeamSwitcherAccountHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-account-header'
			// Horizontal padding matches an item's, so the avatar lines up with the row
			// text below it; vertical is a little looser because this is a header block
			// rather than a row.
			className={cn(
				'flex w-full items-center gap-2 overflow-hidden px-1.5 py-2',
				className
			)}
			{...props}
		/>
	)
}

function TeamSwitcherAccountMedia({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-account-media'
			className={cn(
				'flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md [&_[data-slot=avatar-fallback]]:rounded-md [&_[data-slot=avatar-image]]:rounded-md [&_[data-slot=avatar]]:size-8 [&_[data-slot=avatar]]:rounded-md',
				className
			)}
			{...props}
		/>
	)
}

// The active team as a 28px tile on the switcher's own trigger. A card surface
// with a hairline ring, so a monogram or a transparent logo still reads as a tile.
function TeamSwitcherTriggerMedia({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='team-switcher-trigger-media'
			className={cn(
				'flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-card text-foreground shadow-ring-hard-md [&_[data-slot=avatar-fallback]]:rounded-md [&_[data-slot=avatar-fallback]]:bg-card [&_[data-slot=avatar-fallback]]:text-foreground [&_[data-slot=avatar-image]]:rounded-md [&_[data-slot=avatar]]:size-7 [&_[data-slot=avatar]]:rounded-md',
				className
			)}
			{...props}
		/>
	)
}

function TeamSwitcherAccountIdentity({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-account-identity'
			className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', className)}
			{...props}
		/>
	)
}

function TeamSwitcherAccountTitle({
	className,
	...props
}: React.ComponentProps<typeof Text>) {
	return (
		<Text
			as='span'
			data-slot='team-switcher-account-title'
			variant='sm'
			weight='medium'
			className={cn('w-full', className)}
			truncate
			{...props}
		/>
	)
}

function TeamSwitcherAccountDescription({
	className,
	...props
}: React.ComponentProps<typeof Text>) {
	return (
		<Text
			as='span'
			data-slot='team-switcher-account-description'
			variant='xs'
			className={cn('w-full', className)}
			tone='muted'
			truncate
			{...props}
		/>
	)
}

function TeamSwitcherAccountActions({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-account-actions'
			className={cn('flex shrink-0 items-center', className)}
			{...props}
		/>
	)
}

function TeamSwitcherPanels({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-panels'
			className={cn('flex w-full flex-col', className)}
			{...props}
		/>
	)
}

function TeamSwitcherGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='team-switcher-group'
			// No padding of its own: the menu already insets by p-1, and a second one
			// pushed items in while separators stayed at the menu's inset, so every
			// separator overhung the rows it divided.
			className={cn('flex w-full flex-col items-start overflow-visible', className)}
			{...props}
		/>
	)
}

function TeamSwitcherLabel({ className, ...props }: React.ComponentProps<typeof Text>) {
	return (
		<Text
			as='div'
			data-slot='team-switcher-label'
			variant='xs'
			weight='medium'
			className={cn('flex w-full items-center px-1.5 py-1', className)}
			tone='muted'
			{...props}
		/>
	)
}

type TeamSwitcherItemProps = useRender.ComponentProps<'button'> &
	VariantProps<typeof teamSwitcherItemVariants> & {
		active?: boolean
		checked?: boolean
	}

function TeamSwitcherItem({
	active,
	checked,
	children,
	className,
	density = 'default',
	render,
	variant = 'default',
	...props
}: TeamSwitcherItemProps) {
	const mergedProps = mergeProps<'button'>(
		{
			type: 'button',
			className: cn(teamSwitcherItemVariants({ variant, density }), className)
		},
		props
	)

	return useRender({
		defaultTagName: 'button',
		props: {
			...mergedProps,
			...(active ? { 'data-active': true } : {}),
			...(checked ? { 'data-checked': true } : {}),
			children: (
				<>
					{children}
					{checked ? (
						<CheckIcon
							aria-hidden='true'
							data-slot='team-switcher-item-check'
							className='absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground-icon'
						/>
					) : null}
				</>
			)
		},
		render,
		state: {
			slot: 'team-switcher-item',
			active,
			checked,
			variant,
			density
		}
	})
}

function TeamSwitcherItemMedia({
	className,
	variant = 'icon',
	...props
}: React.ComponentProps<'span'> & VariantProps<typeof teamSwitcherItemMediaVariants>) {
	return (
		<span
			data-slot='team-switcher-item-media'
			data-variant={variant}
			className={cn(teamSwitcherItemMediaVariants({ variant }), className)}
			{...props}
		/>
	)
}

function TeamSwitcherItemContent({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='team-switcher-item-content'
			className={cn(
				'flex min-w-0 flex-col items-start gap-0.5 overflow-hidden text-left',
				className
			)}
			{...props}
		/>
	)
}

function TeamSwitcherItemTitle({
	className,
	...props
}: React.ComponentProps<typeof Text>) {
	return (
		<Text
			as='span'
			data-slot='team-switcher-item-title'
			variant='sm'
			className={cn('w-full', className)}
			truncate
			{...props}
		/>
	)
}

function TeamSwitcherItemSubtitle({
	className,
	...props
}: React.ComponentProps<typeof Text>) {
	return (
		<Text
			as='span'
			data-slot='team-switcher-item-subtitle'
			variant='xs'
			className={cn('w-full', className)}
			tone='muted'
			{...props}
		/>
	)
}

function TeamSwitcherItemTrailing({ className, ...props }: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot='team-switcher-item-trailing'
			className={cn(
				'ml-auto flex shrink-0 items-center justify-center text-muted-foreground-icon',
				className
			)}
			{...props}
		/>
	)
}

function TeamSwitcherSeparator({
	className,
	...props
}: React.ComponentProps<typeof Separator>) {
	return (
		<Separator
			data-slot='team-switcher-separator'
			orientation='horizontal'
			className={cn('-mx-1 my-1 h-px bg-border', className)}
			{...props}
		/>
	)
}

export {
	TeamSwitcherMenu,
	TeamSwitcherPanels,
	TeamSwitcherAccountHeader,
	TeamSwitcherAccountMedia,
	TeamSwitcherTriggerMedia,
	TeamSwitcherAccountIdentity,
	TeamSwitcherAccountTitle,
	TeamSwitcherAccountDescription,
	TeamSwitcherAccountActions,
	TeamSwitcherGroup,
	TeamSwitcherLabel,
	TeamSwitcherItem,
	TeamSwitcherItemMedia,
	TeamSwitcherItemContent,
	TeamSwitcherItemTitle,
	TeamSwitcherItemSubtitle,
	TeamSwitcherItemTrailing,
	TeamSwitcherSeparator,
	teamSwitcherMenuVariants,
	teamSwitcherItemVariants,
	teamSwitcherItemMediaVariants
}
export type { TeamSwitcherMenuProps, TeamSwitcherItemProps }
