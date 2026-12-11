import {
	Group as GroupPrimitive,
	type GroupProps as GroupPrimitiveProps,
	Panel as PanelPrimitive,
	type PanelProps as PanelPrimitiveProps,
	Separator as SeparatorPrimitive,
	type SeparatorProps as SeparatorPrimitiveProps
} from 'react-resizable-panels'
import { cn } from '../lib/cn'

/**
 * Resizable layout primitives over `react-resizable-panels` v4.
 *
 * Sizes accept real CSS units — numbers are pixels, so a panel can declare
 * `minSize={320} maxSize={640}` and keep those bounds as the group resizes.
 * Pair that with `groupResizeBehavior='preserve-pixel-size'` on the fixed
 * panels so window resizes are absorbed by the flexible one instead of
 * rescaling every panel proportionally.
 *
 * `ResizableHandle` renders the library's `Separator`, which already carries
 * `role='separator'`, `tabIndex`, and the `aria-value*` set, so keyboard
 * resize and screen-reader announcements come for free. Double-clicking a
 * handle resets its panel to `defaultSize` unless `disableDoubleClick` is set.
 *
 * Panel width is driven by `flex-grow`, which the library rewrites on every
 * layout recompute — drags, window resizes, and any sibling animating its own
 * width. Never transition that property unconditionally: gate it on a state
 * the consumer sets for the one interaction that should animate, or the panel
 * visibly chases every recompute.
 */

type ResizableGroupProps = GroupPrimitiveProps

/**
 * The group does not clip. The library defaults it to `overflow: hidden` via an
 * inline style — no class can override that, but it spreads the `style` prop
 * after its own defaults, so this can.
 *
 * Clipping is wrong for this design system: panel surfaces carry
 * `shadow-ring-*`, which is a 1px ring plus drop shadows reaching ~5px to the
 * sides and ~9px below the border box. Panels lay out flush with the group's
 * content box, so a clipping group shears all of that off on its outermost
 * sides — the ring outright, and the drop shadow mid-falloff, which reads as a
 * hard thick edge rather than a soft one. Containment is already handled a
 * level down, where each panel's own element clips its content.
 *
 * Consumers can still pass `style` to opt back into clipping.
 */
function ResizableGroup({ className, style, ...props }: ResizableGroupProps) {
	return (
		<GroupPrimitive
			data-slot='resizable-group'
			className={cn('flex h-full min-h-0 w-full min-w-0', className)}
			style={{ overflow: 'visible', ...style }}
			{...props}
		/>
	)
}

type ResizablePanelProps = PanelPrimitiveProps

function ResizablePanel({ className, ...props }: ResizablePanelProps) {
	return (
		<PanelPrimitive
			data-slot='resizable-panel'
			className={cn('flex min-h-0 min-w-0 flex-col', className)}
			{...props}
		/>
	)
}

type ResizableHandleProps = SeparatorPrimitiveProps & {
	/** `row` for a vertical group's stacked panels. A prop rather than upstream's
	    `aria-[orientation]` so call-site `aria-disabled:h-0` still outranks the gutter. */
	orientation?: 'column' | 'row'
}

/**
 * Sized to the gutter it replaces, so the handle *is* the gap between panels
 * rather than an extra divider added next to one. The hairline only appears on
 * hover/focus; at rest the gutter reads exactly as it did before.
 */
function ResizableHandle({
	className,
	orientation = 'column',
	...props
}: ResizableHandleProps) {
	return (
		<SeparatorPrimitive
			data-slot='resizable-handle'
			className={cn(
				'relative outline-none',
				orientation === 'column'
					? 'w-1.5 after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2'
					: 'h-1.5 w-full after:absolute after:inset-x-0 after:top-1/2 after:h-px after:-translate-y-1/2',
				'after:bg-transparent after:transition-colors',
				'after:duration-(--duration-quick) after:ease-smooth-out',
				'hover:after:bg-border focus-visible:after:bg-ring',
				className
			)}
			{...props}
		/>
	)
}

export { ResizableGroup, ResizableHandle, ResizablePanel }
export type { ResizableGroupProps, ResizableHandleProps, ResizablePanelProps }

// Re-exported so consumers drive panels through the design-system entry point
// instead of taking their own dependency on react-resizable-panels.
export { useDefaultLayout, useGroupRef, usePanelRef } from 'react-resizable-panels'
export type {
	GroupImperativeHandle,
	Layout,
	LayoutChangedMeta,
	PanelImperativeHandle,
	PanelSize
} from 'react-resizable-panels'
