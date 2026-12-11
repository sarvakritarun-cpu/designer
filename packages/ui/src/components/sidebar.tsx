import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import {
	AudioWaveform,
	BadgeCheck,
	Bell,
	ChevronDown,
	ChevronRight,
	ChevronsUpDown,
	Command,
	CreditCard,
	GalleryVerticalEnd,
	LogOut,
	type LucideIcon,
	Minus,
	MoreHorizontal,
	PanelLeft,
	Plus,
	Sparkles,
	SquareTerminal
} from 'lucide-react'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cn } from '../lib/cn'
import { ScrollArea, type ScrollFadeEdges } from './scroll-area'

type SidebarVisualState = 'default' | 'hover' | 'active' | 'focused'
type SidebarMenuButtonVariant = 'default' | 'chrome'
type SidebarIconProp = LucideIcon | React.ElementType | React.ReactNode

const SIDEBAR_WIDTH = '248px'
const SIDEBAR_WIDTH_COLLAPSED = '48px'

function getInteractiveStateClasses(
	state: SidebarVisualState = 'default',
	variant: SidebarMenuButtonVariant = 'default'
) {
	if (state === 'active' || state === 'hover') {
		if (variant === 'chrome') {
			return 'border border-border-overlay bg-muted-overlay text-foreground'
		}

		return 'bg-sidebar-accent text-sidebar-accent-foreground'
	}

	if (state === 'focused') {
		return 'ring-2 ring-sidebar-ring/50'
	}

	return ''
}

function SidebarIcon({
	icon,
	className,
	'aria-hidden': ariaHidden = true
}: {
	icon?: SidebarIconProp
	className?: string
	'aria-hidden'?: boolean
}) {
	if (!icon) {
		return null
	}

	if (
		typeof icon === 'function' ||
		(typeof icon === 'object' &&
			icon !== null &&
			!React.isValidElement(icon) &&
			'$$typeof' in icon)
	) {
		const Icon = icon as React.ElementType
		return (
			<Icon
				aria-hidden={ariaHidden}
				data-icon='inline-start'
				className={cn('size-3.5 shrink-0', className)}
			/>
		)
	}

	return (
		<span
			aria-hidden={ariaHidden}
			data-icon='inline-start'
			/* `size-full` on the glyph so it tracks the wrapper whatever a caller sizes
			   it to — `big-icon` asks for size-5 and used to leave a size-4 glyph in it. */
			className={cn(
				'flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-full [&_svg]:shrink-0',
				className
			)}>
			{icon}
		</span>
	)
}

type SidebarContextValue = {
	collapsed: boolean
	setCollapsed: (collapsed: boolean) => void
	toggleCollapsed: () => void
}

const SidebarContext = React.createContext<SidebarContextValue | null>(null)

function useSidebar() {
	const context = React.useContext(SidebarContext)

	if (!context) {
		throw new Error('useSidebar must be used within SidebarProvider.')
	}

	return context
}

type SidebarProviderProps = React.ComponentProps<'div'> & {
	defaultCollapsed?: boolean
	collapsed?: boolean
	onCollapsedChange?: (collapsed: boolean) => void
}

function SidebarProvider({
	defaultCollapsed = false,
	collapsed: collapsedProp,
	onCollapsedChange,
	className,
	children,
	...props
}: SidebarProviderProps) {
	const [uncontrolledCollapsed, setUncontrolledCollapsed] =
		React.useState(defaultCollapsed)
	const collapsed = collapsedProp ?? uncontrolledCollapsed

	const setCollapsed = React.useCallback(
		(nextCollapsed: boolean) => {
			onCollapsedChange?.(nextCollapsed)

			if (collapsedProp === undefined) {
				setUncontrolledCollapsed(nextCollapsed)
			}
		},
		[collapsedProp, onCollapsedChange]
	)

	const toggleCollapsed = React.useCallback(() => {
		setCollapsed(!collapsed)
	}, [collapsed, setCollapsed])

	const value = React.useMemo(
		() => ({ collapsed, setCollapsed, toggleCollapsed }),
		[collapsed, setCollapsed, toggleCollapsed]
	)

	return (
		<SidebarContext.Provider value={value}>
			<div
				data-slot='sidebar-provider'
				data-collapsed={collapsed}
				className={cn('group/sidebar-provider flex min-h-0 w-full', className)}
				{...props}>
				{children}
			</div>
		</SidebarContext.Provider>
	)
}

type SidebarProps = React.ComponentProps<'aside'> & {
	collapsed?: boolean
}

function Sidebar({ collapsed, className, style, ...props }: SidebarProps) {
	const context = React.useContext(SidebarContext)
	const isCollapsed = collapsed ?? context?.collapsed ?? false

	return (
		<aside
			data-slot='sidebar'
			data-collapsed={isCollapsed}
			style={
				{
					'--sidebar-width': SIDEBAR_WIDTH,
					'--sidebar-width-collapsed': SIDEBAR_WIDTH_COLLAPSED,
					...style
				} as React.CSSProperties
			}
			className={cn(
				'flex h-full min-h-0 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground',
				'w-[var(--sidebar-width)] data-[collapsed=true]:w-[var(--sidebar-width-collapsed)]',
				className
			)}
			{...props}
		/>
	)
}

function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-header'
			className={cn('flex shrink-0 items-center gap-2 p-2', className)}
			{...props}
		/>
	)
}

type SidebarContentProps = React.ComponentProps<'div'> & {
	/**
	 * Fades the nav at these edges while it is scrolled past them, on an overlay scrollbar that
	 * never narrows the items; omitted, it is a plain scroll box and nothing fades.
	 */
	fade?: ScrollFadeEdges
}

function SidebarContent({
	className,
	fade,
	ref,
	children,
	...props
}: SidebarContentProps) {
	if (fade)
		return (
			<ScrollArea
				data-slot='sidebar-content'
				data-fade={fade}
				variant='unstyled'
				fade={fade}
				className='min-h-0 flex-1'
				viewportRef={ref}
				contentClassName={cn('flex flex-col', className)}>
				{children}
			</ScrollArea>
		)
	return (
		<div
			ref={ref}
			data-slot='sidebar-content'
			className={cn(
				'flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden',
				className
			)}
			{...props}>
			{children}
		</div>
	)
}

function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-footer'
			className={cn('flex shrink-0 flex-col gap-2 p-2', className)}
			{...props}
		/>
	)
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-separator'
			role='separator'
			className={cn('my-1 h-px w-full shrink-0 bg-sidebar-border', className)}
			{...props}
		/>
	)
}

type SidebarHeaderButtonProps = ButtonPrimitive.Props & {
	icon?: SidebarIconProp
	visualState?: Exclude<SidebarVisualState, 'active'>
}

function SidebarHeaderButton({
	icon = PanelLeft,
	visualState = 'default',
	className,
	'aria-label': ariaLabel = 'Toggle sidebar',
	...props
}: SidebarHeaderButtonProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-header-button'
			type='button'
			aria-label={ariaLabel}
			className={cn(
				'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
				getInteractiveStateClasses(visualState),
				visualState === 'hover' && 'bg-accent text-foreground',
				visualState === 'focused' && 'ring-ring/50',
				className
			)}
			{...props}>
			<SidebarIcon icon={icon} />
		</ButtonPrimitive>
	)
}

type SidebarMediaAssetProps = React.ComponentProps<'div'> & {
	variant?: 'icon' | 'avatar'
	icon?: SidebarIconProp
	src?: string
	alt?: string
	fallback?: string
}

function SidebarMediaAsset({
	variant = 'icon',
	icon = GalleryVerticalEnd,
	src,
	alt = '',
	fallback = 'SL',
	className,
	...props
}: SidebarMediaAssetProps) {
	if (variant === 'avatar') {
		return (
			<div
				data-slot='sidebar-media-asset'
				data-variant='avatar'
				className={cn(
					'flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-background text-xs font-semibold text-sidebar-foreground',
					className
				)}
				{...props}>
				{src ? (
					<img src={src} alt={alt} className='size-full object-cover' />
				) : (
					<span aria-hidden>{fallback.slice(0, 2).toUpperCase()}</span>
				)}
			</div>
		)
	}

	return (
		<div
			data-slot='sidebar-media-asset'
			data-variant='icon'
			className={cn(
				'flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground',
				className
			)}
			{...props}>
			<SidebarIcon icon={icon} />
		</div>
	)
}

type SidebarCollapseIconProps = React.ComponentProps<'span'> & {
	active?: boolean
	variant?: 'horizontal' | 'vertical' | 'up-down' | 'plus-minus'
}

function SidebarCollapseIcon({
	active = false,
	variant = 'horizontal',
	className,
	...props
}: SidebarCollapseIconProps) {
	const Icon =
		variant === 'vertical'
			? ChevronDown
			: variant === 'up-down'
				? ChevronsUpDown
				: variant === 'plus-minus' && active
					? Minus
					: variant === 'plus-minus'
						? Plus
						: ChevronRight

	return (
		<span
			data-slot='sidebar-collapse-icon'
			data-active={active}
			data-variant={variant}
			className={cn(
				'flex size-3.5 shrink-0 items-center justify-center transition-transform',
				active && variant === 'horizontal' && 'rotate-90',
				active && (variant === 'vertical' || variant === 'up-down') && 'rotate-180',
				className
			)}
			{...props}>
			<Icon aria-hidden className='size-full shrink-0' />
		</span>
	)
}

type SidebarGroupProps = React.ComponentProps<'section'> & {
	collapsed?: boolean
}

function SidebarGroup({ collapsed, className, ...props }: SidebarGroupProps) {
	const context = React.useContext(SidebarContext)
	const isCollapsed = collapsed ?? context?.collapsed ?? false

	return (
		<section
			data-slot='sidebar-group'
			data-collapsed={isCollapsed}
			className={cn(
				'flex flex-col items-start p-2',
				isCollapsed ? 'w-12' : 'w-[248px]',
				className
			)}
			{...props}
		/>
	)
}

/** The trailing text slot shared by group labels and menu buttons. */
function SidebarMeta({ children }: { children: React.ReactNode }) {
	return (
		<span
			data-slot='sidebar-meta'
			className='shrink-0 text-xs leading-4 font-normal text-sidebar-foreground/70 tabular-nums'>
			{children}
		</span>
	)
}

type SidebarGroupLabelProps = React.ComponentProps<'div'> & {
	label?: React.ReactNode
	/** Muted text before the chevron or action, such as a count. */
	meta?: React.ReactNode
	textSize?: 'sm' | 'xs'
	variant?: 'default' | 'collapsible' | 'action'
	visualState?: Exclude<SidebarVisualState, 'active' | 'focused'>
	collapseActive?: boolean
	actionLabel?: string
	onActionClick?: React.MouseEventHandler<HTMLButtonElement>
}

function SidebarGroupLabel({
	label,
	meta,
	children,
	textSize = 'sm',
	variant = 'default',
	visualState = 'default',
	collapseActive = false,
	actionLabel = 'Add group item',
	onActionClick,
	className,
	...props
}: SidebarGroupLabelProps) {
	const isHover = visualState === 'hover'

	return (
		<div
			data-slot='sidebar-group-label'
			data-variant={variant}
			data-state={visualState}
			data-text-size={textSize}
			className={cn(
				'flex h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-sidebar-foreground transition-colors',
				isHover && 'bg-sidebar-accent text-sidebar-accent-foreground',
				className
			)}
			{...props}>
			<span
				className={cn(
					'min-w-0 flex-1 truncate font-medium',
					textSize === 'xs' ? 'text-xs leading-4' : 'text-sm leading-[18px]'
				)}>
				{children ?? label ?? 'Group title'}
			</span>
			{meta !== undefined && meta !== null ? <SidebarMeta>{meta}</SidebarMeta> : null}
			{/* Right when closed, down when open, as a disclosure reads. */}
			{variant === 'collapsible' ? (
				<SidebarCollapseIcon
					variant='horizontal'
					active={collapseActive}
					className='text-current'
				/>
			) : null}
			{variant === 'action' ? (
				<SidebarGroupAction
					aria-label={actionLabel}
					onClick={onActionClick}
					visualState={isHover ? 'hover' : 'default'}
				/>
			) : null}
		</div>
	)
}

type SidebarGroupActionProps = ButtonPrimitive.Props & {
	icon?: SidebarIconProp
	visualState?: Exclude<SidebarVisualState, 'active'>
}

function SidebarGroupAction({
	icon = Plus,
	visualState = 'default',
	className,
	...props
}: SidebarGroupActionProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-group-action'
			type='button'
			className={cn(
				'flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring/50 disabled:pointer-events-none disabled:opacity-50',
				getInteractiveStateClasses(visualState),
				className
			)}
			{...props}>
			<SidebarIcon icon={icon} />
		</ButtonPrimitive>
	)
}

function SidebarMenu({ className, ...props }: React.ComponentProps<'ul'>) {
	return (
		<ul
			data-slot='sidebar-menu'
			className={cn('flex w-full min-w-0 flex-col items-start', className)}
			{...props}
		/>
	)
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<'li'>) {
	return (
		<li
			data-slot='sidebar-menu-item'
			className={cn('w-full min-w-0', className)}
			{...props}
		/>
	)
}

const sidebarMenuButtonVariants = cva(
	'group/sidebar-menu-button flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md p-2 text-left text-sm leading-none text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default: '',
				chrome:
					'rounded-lg text-muted-foreground-icon hover:border hover:border-border-overlay hover:bg-muted-overlay hover:text-foreground'
			},
			kind: {
				simple: 'h-8',
				collapsible: 'h-8',
				dropdown: 'h-8',
				tree: 'h-8',
				badge: 'h-8',
				checkbox: 'h-8',
				'big-icon': 'h-12 gap-3 rounded-lg'
			},
			size: {
				default: '',
				// 7px matches where a collapsed sm button centres its icon, so the icon and
				// highlight stay put when the button toggles between collapsed and labelled.
				sm: 'h-7 px-1.75',
				rail: 'h-9 px-2',
				// A 28px tile in the rail slot: centred on the rail's 18px icons, its label in line with theirs.
				'rail-tile': 'h-9 gap-0.75 px-0.75'
			},
			collapsed: {
				true: 'size-8 justify-center p-2',
				false: ''
			}
		},
		compoundVariants: [
			{
				collapsed: true,
				size: 'sm',
				className: 'size-7 p-0'
			},
			{
				collapsed: true,
				size: 'rail',
				className: 'size-[34px] p-2'
			},
			{
				collapsed: true,
				size: 'rail-tile',
				className: 'size-[34px] p-0.75'
			}
		],
		defaultVariants: {
			variant: 'default',
			kind: 'simple',
			size: 'default',
			collapsed: false
		}
	}
)

type SidebarMenuButtonProps = Omit<ButtonPrimitive.Props, 'children'> &
	VariantProps<typeof sidebarMenuButtonVariants> & {
		active?: boolean
		badgeVariant?: 'default' | 'quiet'
		checked?: boolean
		collapseActive?: boolean
		description?: React.ReactNode
		/** Muted text at the trailing edge, such as a time or a status. */
		meta?: React.ReactNode
		endIcon?: SidebarIconProp
		icon?: SidebarIconProp
		iconClassName?: string
		label?: React.ReactNode
		labelClassName?: string
		badge?: React.ReactNode
		visualState?: SidebarVisualState
		children?: React.ReactNode
	}

function SidebarMenuButton({
	active = false,
	badgeVariant = 'default',
	checked = false,
	collapseActive = false,
	collapsed = false,
	variant = 'default',
	kind = 'simple',
	size = 'default',
	description,
	meta,
	endIcon,
	icon = SquareTerminal,
	label,
	badge,
	visualState = active ? 'active' : 'default',
	children,
	className,
	iconClassName,
	labelClassName,
	...props
}: SidebarMenuButtonProps) {
	const isCollapsed = Boolean(collapsed)
	const labelContent = children ?? label ?? 'Menu Item'
	const showText = !isCollapsed
	const resolvedEndIcon =
		endIcon ??
		(kind === 'dropdown'
			? MoreHorizontal
			: kind === 'collapsible' || kind === 'tree'
				? null
				: undefined)

	return (
		<ButtonPrimitive
			data-slot='sidebar-menu-button'
			data-active={active || undefined}
			data-kind={kind}
			data-collapsed={isCollapsed}
			type='button'
			className={cn(
				sidebarMenuButtonVariants({
					variant,
					kind,
					size,
					collapsed: isCollapsed
				}),
				getInteractiveStateClasses(visualState, variant ?? undefined),
				className
			)}
			{...props}>
			<SidebarIcon
				icon={icon}
				className={cn(
					kind === 'big-icon' && !isCollapsed && 'size-5',
					size === 'rail' && 'size-4.5',
					size === 'rail-tile' && 'size-7',
					iconClassName
				)}
			/>
			{showText ? (
				<span className='flex min-w-0 flex-1 flex-col gap-0.5'>
					<span
						className={cn(
							'truncate',
							kind === 'big-icon' ? 'font-medium leading-[18px]' : 'font-normal',
							labelClassName
						)}>
						{labelContent}
					</span>
					{kind === 'big-icon' && description ? (
						<span className='truncate text-xs leading-4 text-sidebar-foreground/70 group-hover/sidebar-menu-button:text-sidebar-accent-foreground/70'>
							{description}
						</span>
					) : null}
				</span>
			) : null}
			{showText && meta !== undefined && meta !== null ? (
				<SidebarMeta>{meta}</SidebarMeta>
			) : null}
			{showText && kind === 'badge' ? (
				<SidebarMenuBadge variant={badgeVariant}>{badge ?? '12'}</SidebarMenuBadge>
			) : null}
			{showText && kind === 'checkbox' ? (
				<span
					aria-hidden
					data-checked={checked}
					className='ml-auto flex size-4 items-center justify-center rounded-sm border border-sidebar-border bg-sidebar data-[checked=true]:bg-sidebar-primary data-[checked=true]:text-sidebar-primary-foreground'>
					{checked ? <BadgeCheck className='size-3' /> : null}
				</span>
			) : null}
			{showText && (kind === 'collapsible' || kind === 'tree') ? (
				<SidebarCollapseIcon
					active={collapseActive}
					variant={kind === 'tree' ? 'vertical' : 'horizontal'}
					className='ml-auto'
				/>
			) : null}
			{showText && resolvedEndIcon ? (
				<SidebarIcon icon={resolvedEndIcon} className='ml-auto' />
			) : null}
		</ButtonPrimitive>
	)
}

type SidebarMenuBadgeProps = React.ComponentProps<'span'> & {
	variant?: 'default' | 'quiet'
}

function SidebarMenuBadge({
	className,
	variant = 'default',
	...props
}: SidebarMenuBadgeProps) {
	return (
		<span
			data-slot='sidebar-menu-badge'
			className={cn(
				'ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-medium leading-4',
				variant === 'default' && 'bg-primary text-primary-foreground',
				variant === 'quiet' && 'bg-muted text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

type SidebarMenuSubProps = React.ComponentProps<'ul'> & {
	variant?: 'border' | 'default' | 'indent'
}

function SidebarMenuSub({
	variant = 'border',
	className,
	...props
}: SidebarMenuSubProps) {
	return (
		<ul
			data-slot='sidebar-menu-sub'
			data-variant={variant}
			className={cn(
				// Auto width, not w-full: the border variant's ml-4 would push a full-width list past the edge.
				'flex min-w-0 flex-col items-start gap-1',
				// mr-3 mirrors pl-3, centring the item highlights between the guide line and the column edge.
				variant === 'border' && 'ml-4 mr-3 border-l border-sidebar-border py-0.5 pl-3',
				variant !== 'border' && 'w-full',
				variant === 'indent' && 'px-1.5 py-0.5',
				className
			)}
			{...props}
		/>
	)
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<'li'>) {
	return (
		<li
			data-slot='sidebar-menu-sub-item'
			className={cn('w-full min-w-0', className)}
			{...props}
		/>
	)
}

type SidebarMenuSubButtonProps = ButtonPrimitive.Props & {
	active?: boolean
	icon?: SidebarIconProp
	label?: React.ReactNode
	visualState?: SidebarVisualState
	children?: React.ReactNode
}

function SidebarMenuSubButton({
	active = false,
	icon,
	label,
	visualState = active ? 'active' : 'default',
	children,
	className,
	...props
}: SidebarMenuSubButtonProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-menu-sub-button'
			data-active={active || undefined}
			type='button'
			className={cn(
				'flex h-7 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm leading-none text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/50 disabled:pointer-events-none disabled:opacity-50',
				getInteractiveStateClasses(visualState),
				className
			)}
			{...props}>
			<SidebarIcon icon={icon} />
			<span className='min-w-0 flex-1 truncate'>
				{children ?? label ?? 'Sub Menu Item'}
			</span>
		</ButtonPrimitive>
	)
}

type SidebarPopoverTriggerProps = ButtonPrimitive.Props & {
	icon?: SidebarIconProp
	label?: React.ReactNode
	visualState?: Exclude<SidebarVisualState, 'active' | 'focused'>
	children?: React.ReactNode
}

function SidebarPopoverTrigger({
	icon = Command,
	label,
	visualState = 'default',
	children,
	className,
	...props
}: SidebarPopoverTriggerProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-popover-trigger'
			type='button'
			className={cn(
				'inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-1.5 py-2 text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/50 disabled:pointer-events-none disabled:opacity-50',
				visualState === 'hover' && 'bg-sidebar-accent text-sidebar-accent-foreground',
				className
			)}
			{...props}>
			<span className='flex size-5 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground [&_svg]:size-3'>
				<SidebarIcon icon={icon} className='size-3' />
			</span>
			<span className='shrink-0 text-sm font-semibold leading-[18px]'>
				{children ?? label ?? 'Acme Inc'}
			</span>
			<SidebarCollapseIcon variant='vertical' className='opacity-50' aria-hidden />
		</ButtonPrimitive>
	)
}

type SidebarPopoverMenuProps = React.ComponentProps<'div'>

function SidebarPopoverMenu({ className, ...props }: SidebarPopoverMenuProps) {
	return (
		<div
			data-slot='sidebar-popover-menu'
			className={cn(
				'flex w-[316px] flex-col items-start overflow-hidden rounded-md border border-foreground/10 bg-popover text-popover-foreground shadow-md',
				className
			)}
			{...props}
		/>
	)
}

function SidebarPopoverMenuGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-popover-menu-group'
			className={cn('flex w-full flex-col items-start p-1', className)}
			{...props}
		/>
	)
}

function SidebarPopoverMenuGroupTitle({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-popover-menu-group-title'
			className={cn(
				'flex w-full items-center px-2 py-1.5 text-xs font-medium leading-4 text-muted-foreground',
				className
			)}
			{...props}
		/>
	)
}

function SidebarPopoverMenuSeparator({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='sidebar-popover-menu-separator'
			role='separator'
			className={cn('h-px w-full bg-border', className)}
			{...props}
		/>
	)
}

type SidebarPopoverMenuItemProps = ButtonPrimitive.Props & {
	icon?: SidebarIconProp
	label?: React.ReactNode
	shortcut?: React.ReactNode
	visualState?: Exclude<SidebarVisualState, 'active'>
	children?: React.ReactNode
}

function SidebarPopoverMenuItem({
	icon = Command,
	label,
	shortcut,
	visualState = 'default',
	children,
	className,
	...props
}: SidebarPopoverMenuItemProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-popover-menu-item'
			type='button'
			className={cn(
				'flex h-10 w-full cursor-pointer items-center gap-2 rounded-xs p-2 text-left text-sm leading-[18px] text-popover-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
				visualState === 'hover' && 'bg-accent',
				visualState === 'focused' && 'ring-1 ring-ring',
				className
			)}
			{...props}>
			<span className='flex size-6 shrink-0 items-center justify-center rounded-xs border border-border [&_svg]:size-4'>
				<SidebarIcon icon={icon} />
			</span>
			<span className='min-w-0 flex-1 truncate'>{children ?? label ?? 'Acme Inc'}</span>
			{shortcut ? (
				<span className='shrink-0 text-xs leading-4 text-popover-foreground/60'>
					{shortcut}
				</span>
			) : null}
		</ButtonPrimitive>
	)
}

type SidebarPopoverProps = React.ComponentProps<'div'> & {
	open?: boolean
}

function SidebarPopover({
	open = true,
	className,
	children,
	...props
}: SidebarPopoverProps) {
	return (
		<div
			data-slot='sidebar-popover'
			data-open={open}
			className={cn(
				'flex flex-col items-start data-[open=false]:[&_[data-slot=sidebar-popover-menu]]:hidden',
				className
			)}
			{...props}>
			{children}
		</div>
	)
}

type SidebarAccountDropdownProps = React.ComponentProps<'div'> & {
	name?: string
	email?: string
	avatarSrc?: string
}

function SidebarAccountDropdown({
	name = 'shadcn',
	email = 'm@example.com',
	avatarSrc,
	className,
	...props
}: SidebarAccountDropdownProps) {
	return (
		<div
			data-slot='sidebar-account-dropdown'
			className={cn(
				'flex w-56 flex-col overflow-hidden rounded-md border border-foreground/10 bg-popover p-1 text-popover-foreground shadow-md',
				className
			)}
			{...props}>
			<div className='flex h-11 items-center gap-2 rounded-xs px-1 py-1.5'>
				<SidebarMediaAsset variant='avatar' src={avatarSrc} alt='' fallback={name} />
				<div className='flex min-w-0 flex-1 flex-col gap-0.5'>
					<span className='truncate text-sm font-semibold leading-none'>{name}</span>
					<span className='truncate text-xs leading-none text-popover-foreground/70'>
						{email}
					</span>
				</div>
			</div>
			<SidebarPopoverMenuSeparator className='my-1' />
			<SidebarAccountDropdownItem icon={Sparkles}>
				Upgrade to Pro
			</SidebarAccountDropdownItem>
			<SidebarPopoverMenuSeparator className='my-1' />
			<SidebarAccountDropdownItem icon={BadgeCheck}>Account</SidebarAccountDropdownItem>
			<SidebarAccountDropdownItem icon={CreditCard}>Billing</SidebarAccountDropdownItem>
			<SidebarAccountDropdownItem icon={Bell}>Notifications</SidebarAccountDropdownItem>
			<SidebarPopoverMenuSeparator className='my-1' />
			<SidebarAccountDropdownItem icon={LogOut}>Log out</SidebarAccountDropdownItem>
		</div>
	)
}

type SidebarAccountDropdownItemProps = ButtonPrimitive.Props & {
	icon?: SidebarIconProp
	children?: React.ReactNode
}

function SidebarAccountDropdownItem({
	icon,
	children,
	className,
	...props
}: SidebarAccountDropdownItemProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-account-dropdown-item'
			type='button'
			className={cn(
				'flex h-7 w-full cursor-pointer items-center gap-2 rounded-xs px-2 py-1 text-left text-sm leading-[18px] text-popover-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
				className
			)}
			{...props}>
			<SidebarIcon icon={icon} />
			<span className='min-w-0 flex-1 truncate'>{children}</span>
		</ButtonPrimitive>
	)
}

type SidebarInboxItemProps = ButtonPrimitive.Props & {
	contentText?: React.ReactNode
	personName?: React.ReactNode
	time?: React.ReactNode
	titleText?: React.ReactNode
	visualState?: Exclude<SidebarVisualState, 'active' | 'focused'>
}

function SidebarInboxItem({
	contentText = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit interdum hendrerit ex vitae sodales.',
	personName = 'William Smith',
	time = '09:34 AM',
	titleText = 'Meeting Tomorrow',
	visualState = 'default',
	className,
	...props
}: SidebarInboxItemProps) {
	return (
		<ButtonPrimitive
			data-slot='sidebar-inbox-item'
			type='button'
			className={cn(
				'flex w-[323px] cursor-pointer flex-col items-start gap-2 border-b border-sidebar-border p-4 text-left text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/50 disabled:pointer-events-none disabled:opacity-50',
				visualState === 'hover' && 'bg-sidebar-accent text-sidebar-accent-foreground',
				className
			)}
			{...props}>
			<span className='flex w-full items-center justify-between gap-3 text-sm font-normal leading-[18px]'>
				<span className='truncate'>{personName}</span>
				<span className='shrink-0'>{time}</span>
			</span>
			<span className='w-full truncate text-sm font-medium leading-[18px]'>
				{titleText}
			</span>
			<span className='line-clamp-2 w-full text-xs font-normal leading-4'>
				{contentText}
			</span>
		</ButtonPrimitive>
	)
}

function SidebarTeamMenuExample({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<SidebarPopover className={className} {...props}>
			<SidebarPopoverTrigger label='Acme Inc' />
			<SidebarPopoverMenu className='mt-1'>
				<SidebarPopoverMenuGroup>
					<SidebarPopoverMenuGroupTitle>Teams</SidebarPopoverMenuGroupTitle>
					<SidebarPopoverMenuItem icon={Command} shortcut='⌘1'>
						Acme Inc
					</SidebarPopoverMenuItem>
					<SidebarPopoverMenuItem icon={AudioWaveform} shortcut='⌘2'>
						Acme Corp.
					</SidebarPopoverMenuItem>
					<SidebarPopoverMenuItem icon={Command} shortcut='⌘3'>
						Evil Corp.
					</SidebarPopoverMenuItem>
				</SidebarPopoverMenuGroup>
				<SidebarPopoverMenuSeparator />
				<SidebarPopoverMenuGroup>
					<SidebarPopoverMenuItem icon={Plus}>Add team</SidebarPopoverMenuItem>
				</SidebarPopoverMenuGroup>
			</SidebarPopoverMenu>
		</SidebarPopover>
	)
}

export {
	Sidebar,
	SidebarAccountDropdown,
	SidebarAccountDropdownItem,
	SidebarCollapseIcon,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarHeaderButton,
	SidebarInboxItem,
	SidebarMediaAsset,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	sidebarMenuButtonVariants,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarPopover,
	SidebarPopoverMenu,
	SidebarPopoverMenuGroup,
	SidebarPopoverMenuGroupTitle,
	SidebarPopoverMenuItem,
	SidebarPopoverMenuSeparator,
	SidebarPopoverTrigger,
	SidebarProvider,
	SidebarSeparator,
	SidebarTeamMenuExample,
	useSidebar
}
