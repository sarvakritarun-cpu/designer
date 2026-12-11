import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '../lib/cn'
import { ArrowReveal } from './arrow-reveal'
import { SkeletonBlock } from './skeleton'
import { TabsList, type TabsListProps } from './tabs'
import { Text } from './text'

/**
 * CSS variable architecture for FramePanel theming:
 *
 * The Frame parent sets --frame-panel-bg and --frame-panel-border-color.
 * FramePanel consumes them directly via bg-(--frame-panel-bg) and
 * border-(--frame-panel-border-color). This means:
 *
 *   - variant="inverse" overrides those vars on Frame → all panels pick it up
 *   - <FramePanel className="bg-blue-50"> adds a direct utility on the element
 *     which wins over bg-(--frame-panel-bg) by Tailwind source order — no
 *     :not() or !important needed
 */
const frameVariants = cva(
	[
		// `group/frame` renders nothing on its own — it is the hover/focus scope that
		// lets chrome inside a frame reveal itself on `group-hover/frame:`. Named so
		// it survives the unnamed `group` wrappers call sites nest inside panels.
		'group/frame relative flex flex-col bg-card-muted px-(--frame-px) py-(--frame-py) rounded-(--frame-radius)',
		'[--frame-radius:var(--radius-xl)]',
		'[--frame-gap:--spacing(0.75)] [--frame-px:--spacing(0.75)] [--frame-py:--spacing(0.75)] [--frame-panel-header-gap:0rem] [--frame-panel-footer-gap:--spacing(1)]',
		// Default panel token values — overridden per-variant below
		'[--frame-panel-bg:var(--color-card)] [--frame-panel-border-color:var(--color-border)] [--frame-border-color:var(--color-border)]',
		'gap-(--frame-gap) has-[>[data-slot=frame-panel-group]]:gap-0',
		// How far header chrome reaches to sit over the first panel's top border:
		// the header's padding, the gap to that panel (zero once `stacked` or
		// `dense` close the run up), then the border itself. `FrameTabsList` hangs
		// its underline by this.
		'[--frame-first-panel-gap:var(--frame-gap)] data-stacked:[--frame-first-panel-gap:0px] data-dense:[--frame-first-panel-gap:0px]',
		'[--frame-header-reach:calc(var(--frame-panel-header-py)_+_var(--frame-first-panel-gap)_+_1px)]',
		// Concentric inner radius: the panel corner nests smoothly inside the frame
		// corner instead of matching it. The panel sits inset from the frame's outer
		// edge by the frame's 1px border + --frame-px padding, so its radius is
		// reduced by that same gap (radius − gap keeps the two arcs parallel). This
		// base value assumes the bordered default/inverse frame; `ghost` drops the
		// 1px border term and `dense` pins it back to the frame radius (its panels
		// are pulled flush to the edge).
		'[--frame-panel-radius:calc(var(--frame-radius)_-_var(--frame-px)_-_1px)]'
	],
	{
		variants: {
			shadow: {
				true: 'shadow-lg',
				false: ''
			},
			variant: {
				default: 'border border-[var(--frame-border-color)] bg-clip-padding',
				inverse:
					'[--frame-panel-bg:color-mix(in_oklch,var(--color-muted)_40%,transparent)] border border-[var(--frame-border-color)] bg-background bg-clip-padding',
				// No frame border, so the panel is inset by --frame-px padding only.
				ghost: '[--frame-panel-radius:calc(var(--frame-radius)_-_var(--frame-px))]'
			},
			// Header/footer vertical rhythm is tighter than the panel body's, and
			// the gap widens as the frame grows: the bars read as chrome rather than
			// as another content block. py ladder is 1.5 / 1.5 / 2 / 2.5 against a
			// body py of 2 / 3.5 / 4 / 5. `px` is deliberately left level with the
			// body so header, content and footer stay left-aligned.
			// `xs` sits at 1.5 rather than upstream's 0.5: at this rung the body is
			// only 2, so the upstream 4:1 ratio left headers visibly cramped.
			spacing: {
				xs: '[--frame-panel-px:--spacing(2)] [--frame-panel-py:--spacing(2)] [--frame-panel-row-py:--spacing(1.5)] [--frame-panel-header-px:--spacing(2)] [--frame-panel-header-py:--spacing(1.5)] [--frame-panel-footer-px:--spacing(2)] [--frame-panel-footer-py:--spacing(1.5)]',
				sm: '[--frame-panel-px:--spacing(3)] [--frame-panel-py:--spacing(3.5)] [--frame-panel-row-py:--spacing(2)] [--frame-panel-header-px:--spacing(3)] [--frame-panel-header-py:--spacing(1.5)] [--frame-panel-footer-px:--spacing(3)] [--frame-panel-footer-py:--spacing(1.5)]',
				default:
					'[--frame-panel-px:--spacing(4)] [--frame-panel-py:--spacing(4)] [--frame-panel-row-py:--spacing(2.5)] [--frame-panel-header-px:--spacing(4)] [--frame-panel-header-py:--spacing(2)] [--frame-panel-footer-px:--spacing(4)] [--frame-panel-footer-py:--spacing(2)]',
				lg: '[--frame-panel-px:--spacing(5)] [--frame-panel-py:--spacing(5)] [--frame-panel-row-py:--spacing(3)] [--frame-panel-header-px:--spacing(5)] [--frame-panel-header-py:--spacing(2.5)] [--frame-panel-footer-px:--spacing(5)] [--frame-panel-footer-py:--spacing(2.5)]'
			},
			stacked: {
				true: [
					'gap-0 *:has-[+[data-slot=frame-panel]]:rounded-b-none',
					'[&>[data-slot=frame-grid]:has(+[data-slot=frame-panel])]:pb-(--frame-gap)',
					'*:has-[+[data-slot=frame-panel]]:before:hidden',
					'*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:rounded-t-none',
					'*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:border-t-0'
				],
				false: [
					'data-[spacing=sm]:*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:mt-0.5',
					'data-[spacing=default]:*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:mt-1',
					'data-[spacing=lg]:*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:mt-2'
				]
			},
			dense: {
				// Positional rules must stay as parent selectors — cannot be expressed via CSS vars.
				// Padding is 0 and panels are pulled flush to the frame edge (-mx-px), so
				// their corners align with the frame radius rather than nesting inside it.
				true: 'p-0 gap-0 border-[var(--frame-border-color)] [--frame-panel-radius:var(--frame-radius)] [&_[data-slot=frame-panel]]:-mx-px [&_[data-slot=frame-panel]]:before:hidden [&_[data-slot=frame-panel]:last-child]:-mb-px [&:not(:has([data-slot=frame-panel-header]))_[data-slot=frame-panel]:is(:first-child)]:-mt-px',
				false: ''
			}
		},
		defaultVariants: {
			shadow: false,
			variant: 'default',
			spacing: 'default',
			stacked: false,
			dense: false
		}
	}
)

function Frame({
	className,
	shadow,
	variant,
	spacing,
	stacked,
	dense,
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof frameVariants>) {
	return (
		<div
			className={cn(
				frameVariants({ shadow, variant, spacing, stacked, dense }),
				className
			)}
			data-dense={dense ? '' : undefined}
			data-spacing={spacing}
			data-stacked={stacked ? '' : undefined}
			{...props}
			data-slot='frame'
		/>
	)
}

function FramePanel({
	className,
	fit,
	flush,
	interactive,
	...props
}: React.ComponentProps<'div'> & {
	fit?: boolean
	flush?: boolean
	interactive?: boolean
}) {
	return (
		<div
			className={cn(
				// bg-(--frame-panel-bg) and border-(--frame-panel-border-color) consume the
				// CSS vars set by the Frame parent. Any explicit bg-* or border-* class passed
				// via className overrides these by Tailwind source order - no ! needed.
				'group/frame-panel relative overflow-hidden rounded-(--frame-panel-radius) border border-(--frame-panel-border-color) bg-(--frame-panel-bg) bg-clip-padding shadow-xs',
				// `fit` sizes the panel to its content; otherwise it grows to fill the frame.
				!fit && 'grow',
				'before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--frame-panel-radius)_-_1px)] before:shadow-black/5',
				'dark:bg-clip-border dark:before:shadow-white/5',
				// `flush` hands inset to the content: a row list, table, code block or
				// scroll region already pads its own rows, so the panel padding would
				// double it — and the doubled edge reads wider than the gap between
				// rows, where a divider splits the same distance in two.
				flush ? 'p-0' : 'px-(--frame-panel-px) py-(--frame-panel-py)',
				// The whole panel is the hit target, so its states live here rather
				// than on an inner control whose box stops short of the padding.
				// `focus-visible:` covers panels that take focus themselves (those
				// carrying role="button" + tabIndex); `has-[:focus-visible]:` covers
				// panels wrapping the real control — a link that has to stay an
				// anchor for its semantics — where the panel never receives focus
				// and would otherwise draw no ring at all.
				interactive &&
					'cursor-pointer transition-colors outline-none hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 data-selected:border-foreground/55 data-selected:bg-accent/20',
				className
			)}
			{...props}
			// `stacked` and `dense` are sibling rules keyed on this slot, so a
			// caller's own data-slot must not replace it.
			data-slot='frame-panel'
		/>
	)
}

/**
 * A chromeless row inside a `flush` panel. It takes the panel's horizontal inset
 * and the frame's row rhythm from the CSS vars, so a list lines up with the
 * sibling panels for whatever `spacing` the frame chose; consecutive rows get
 * the hairline divider.
 */
function FrameRow({
	className,
	interactive,
	...props
}: React.ComponentProps<'div'> & { interactive?: boolean }) {
	return (
		<div
			className={cn(
				'flex w-full items-center gap-2 px-(--frame-panel-px) py-(--frame-panel-row-py)',
				'[&+[data-slot=frame-row]]:border-t [&+[data-slot=frame-row]]:border-border-soft',
				interactive &&
					'cursor-pointer transition-colors outline-none hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
				className
			)}
			{...props}
			// The divider is a sibling rule keyed on this slot, so a caller's own
			// data-slot must not replace it.
			data-slot='frame-row'
		/>
	)
}

/** Keeps panel padding and gaps inside a paddingless wrapper that can collapse to zero. */
function FramePanelGroup({ children, className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div className={cn('min-h-0', className)} data-slot='frame-panel-group' {...props}>
			<div className='flex flex-col gap-(--frame-gap) pt-(--frame-gap)'>{children}</div>
		</div>
	)
}

// `column` stacks title over description; `row` puts a trailing partner (score
// ring, tab bar, count) opposite the title on one line. A row is no taller than
// a text-only header: its partner sits on the title's line box, and a tab bar
// reaches the panel edge with its underline rather than with height.
const frameChromeVariants = cva('flex', {
	variants: {
		layout: {
			column: 'flex-col',
			row: 'flex-row items-center justify-between gap-2'
		}
	},
	defaultVariants: {
		layout: 'column'
	}
})

/**
 * A 2-D run of panels inside a `Frame`.
 *
 * `Frame` lays its panels out in a column, so a grid needs its own container —
 * and because that container breaks the direct-child chain, `Frame`'s own gap
 * does not reach the panels inside it. This restates the frame gap so a grid
 * keeps the same gutters as the surrounding stack, instead of every call site
 * re-declaring `grid grid-cols-2 gap-…` for itself.
 *
 * Panels here are siblings of each other but not of the frame's own panels, so
 * `stacked` border merging does not apply — use a grid for tiles, not for rows.
 */
function FrameGrid({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			className={cn('grid grid-cols-2 gap-(--frame-gap)', className)}
			data-slot='frame-grid'
			{...props}
		/>
	)
}

function FrameHeader({
	className,
	layout,
	...props
}: React.ComponentProps<'header'> & VariantProps<typeof frameChromeVariants>) {
	return (
		<header
			className={cn(
				frameChromeVariants({ layout }),
				'gap-(--frame-panel-header-gap) px-(--frame-panel-header-px) py-(--frame-panel-header-py)',
				className
			)}
			{...props}
			data-slot='frame-panel-header'
		/>
	)
}

/**
 * The tab bar in a `FrameHeader`. Only the underline hangs down, by
 * `--frame-header-reach`, to sit over the first panel's top border; `z-10`
 * keeps it above that panel, a later positioned sibling that would otherwise
 * paint its border over the line.
 */
function FrameTabsList({ className, ...props }: TabsListProps) {
	return (
		<TabsList
			size='sm'
			variant='edge-line'
			className={cn(
				'z-10 [--tabs-edge-indicator-bottom:calc(-1_*_var(--frame-header-reach))]',
				className
			)}
			{...props}
		/>
	)
}

// Composes `Text` so the type ladder lives in one place and call sites never
// nest a `Text` inside the title to restate its variant, weight, or tone.
function FrameTitle({
	as = 'div',
	children,
	className
}: {
	/** For a frame that is a real item in a list or grid, where its title carries
	 *  the document outline rather than just labelling a section. */
	as?: React.ComponentProps<typeof Text>['as']
	children: React.ReactNode
	className?: string
}) {
	return (
		<Text
			as={as}
			variant='sm'
			weight='medium'
			className={className}
			data-slot='frame-panel-title'>
			{children}
		</Text>
	)
}

/**
 * A `FrameTitle` that drills into another view.
 *
 * Owns the whole affordance — button semantics, the reveal arrow, and the focus
 * ring — because every section that had to hand-roll this grew its own copy of
 * the same class strings. Wrap in a `Tooltip` at the call site when the
 * destination needs naming.
 *
 * The label is styled exactly as `FrameTitle`, so a section that drills in does
 * not sit dimmer than one that doesn't. `ArrowReveal` carries the hover state on
 * its own — it colours itself off `currentColor` per element rather than
 * inheriting from here, so the title needs no tint of its own to animate.
 */
function FrameTitleLink({
	children,
	className,
	...props
}: React.ComponentProps<'button'>) {
	return (
		<button
			className={cn(
				'group flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md text-left',
				'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
				className
			)}
			data-slot='frame-panel-title'
			type='button'
			{...props}>
			<Text as='span' variant='sm' weight='medium' truncate>
				{children}
			</Text>
			<ArrowReveal className='size-3.5' />
		</button>
	)
}

function FrameDescription({
	children,
	className
}: {
	children: React.ReactNode
	className?: string
}) {
	return (
		<Text
			as='div'
			variant='sm'
			tone='muted'
			className={className}
			data-slot='frame-panel-description'>
			{children}
		</Text>
	)
}

function FrameFooter({
	className,
	layout,
	...props
}: React.ComponentProps<'footer'> & VariantProps<typeof frameChromeVariants>) {
	return (
		<footer
			className={cn(
				frameChromeVariants({ layout }),
				'gap-(--frame-panel-footer-gap) px-(--frame-panel-footer-px) py-(--frame-panel-footer-py)',
				layout === 'row' && 'justify-end',
				className
			)}
			{...props}
			data-slot='frame-panel-footer'
		/>
	)
}

// Cycled rather than uniform so a run of skeleton rows reads as labels of
// differing length instead of a stack of identical bars.
const FRAME_SKELETON_ROW_WIDTHS = ['w-24', 'w-32', 'w-28', 'w-20', 'w-36']
const FRAME_SKELETON_LINE_WIDTHS = ['w-3/4', 'w-full', 'w-2/3', 'w-5/6', 'w-1/2']

/**
 * A skeleton row on the `StatRow` line box: a label opposite a value, both on
 * one 18px line. `lines` above 1 switches to the title-over-meta rhythm a
 * result or resource row uses (18px title, 16px lines, 4px gaps), so the
 * skeleton reserves that row's real height rather than a single line's.
 */
function FrameSkeletonRow({ index, lines }: { index: number; lines: number }) {
	if (lines === 1) {
		return (
			<div className='flex w-full items-center justify-between gap-3'>
				<SkeletonBlock
					size='sm'
					className={FRAME_SKELETON_ROW_WIDTHS[index % FRAME_SKELETON_ROW_WIDTHS.length]}
				/>
				<SkeletonBlock className='w-12' size='xs' />
			</div>
		)
	}

	return (
		<div className='flex w-full flex-col gap-1'>
			<SkeletonBlock
				size='sm'
				className={FRAME_SKELETON_LINE_WIDTHS[index % FRAME_SKELETON_LINE_WIDTHS.length]}
			/>
			{Array.from({ length: lines - 1 }).map((_, line) => (
				<SkeletonBlock
					key={line}
					size='xs'
					className={line === lines - 2 ? 'w-2/5' : 'w-full'}
				/>
			))}
		</div>
	)
}

/** A skeleton tile on the `StatTile` rhythm: a 16px label over an 18px value. */
function FrameSkeletonTile() {
	return (
		<div className='flex w-full flex-col gap-0.5'>
			<SkeletonBlock className='w-16' size='xs' />
			<SkeletonBlock className='w-12' size='sm' />
		</div>
	)
}

/**
 * The loading stand-in for a `Frame` section.
 *
 * Renders the chrome and panel run the loaded section will, so the section
 * holds its height while data arrives — a spinner or a lone block in place of a
 * whole panel is what makes the scroll position jump when the data lands. Row
 * and tile skeletons carry the `StatRow` / `StatTile` line boxes, so the only
 * thing a call site has to match is the section's row or tile *count*.
 *
 * `children` are rendered between the header and the run, for a lead block no
 * uniform run can stand in for — a score meter, a code block, a chart.
 *
 * `title` and `variant` shadow the div attribute and `Frame`'s own variant: the
 * props here name the section this stands in for, not the div underneath.
 */
function FrameSkeleton({
	children,
	lines = 1,
	rows = 3,
	spacing = 'xs',
	stacked,
	title,
	variant = 'rows',
	...props
}: Omit<React.ComponentProps<typeof Frame>, 'title' | 'variant'> & {
	lines?: number
	rows?: number
	title?: React.ReactNode
	variant?: 'rows' | 'grid'
}) {
	const isGrid = variant === 'grid'
	const panels = Array.from({ length: rows }, (_, index) => index)

	return (
		<Frame aria-busy='true' spacing={spacing} stacked={stacked ?? !isGrid} {...props}>
			{title ? (
				<FrameHeader>
					<FrameTitle>{title}</FrameTitle>
				</FrameHeader>
			) : null}
			{children}
			{isGrid ? (
				<FrameGrid>
					{panels.map((index) => (
						<FramePanel
							key={index}
							// An odd tile count widens the last tile, the way a grid of stats
							// closes its final row instead of leaving a half-width gap.
							className={rows % 2 === 1 && index === rows - 1 ? 'col-span-2' : undefined}>
							<FrameSkeletonTile />
						</FramePanel>
					))}
				</FrameGrid>
			) : (
				panels.map((index) => (
					<FramePanel key={index}>
						<FrameSkeletonRow index={index} lines={lines} />
					</FramePanel>
				))
			)}
		</Frame>
	)
}

export {
	Frame,
	FrameGrid,
	FramePanel,
	FramePanelGroup,
	FrameRow,
	FrameHeader,
	FrameSkeleton,
	FrameTabsList,
	FrameTitle,
	FrameTitleLink,
	FrameDescription,
	FrameFooter,
	frameChromeVariants,
	frameVariants
}
