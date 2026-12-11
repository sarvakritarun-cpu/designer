/**
 * Redesigned Tooltip (Figma UI Refresh).
 *
 * Separate from `src/components/ui/tooltip.tsx` because the refresh has a
 * tighter 28px composition, Figma-specific arrow placement for all sides, and
 * a composable provider escape hatch. The legacy component is used widely and
 * auto-wraps every tooltip in its own provider, so it stays untouched.
 */
import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip'
import { cn } from '../lib/cn'

function TooltipProvider({ delay = 80, ...props }: TooltipPrimitive.Provider.Props) {
	return (
		<TooltipPrimitive.Provider data-slot='tooltip-provider' delay={delay} {...props} />
	)
}

function Tooltip({
	withProvider = true,
	...props
}: TooltipPrimitive.Root.Props & {
	withProvider?: boolean
}) {
	const root = <TooltipPrimitive.Root data-slot='tooltip' {...props} />

	if (!withProvider) return root

	return <TooltipProvider>{root}</TooltipProvider>
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
	return <TooltipPrimitive.Trigger data-slot='tooltip-trigger' {...props} />
}

function TooltipArrow({ className, ...props }: TooltipPrimitive.Arrow.Props) {
	return (
		<TooltipPrimitive.Arrow
			data-slot='tooltip-arrow'
			className={cn(
				'z-[100] size-2.5 rotate-45 rounded-[2px] bg-default fill-default data-[side=bottom]:top-[-5px] data-[side=left]:right-[-5px] data-[side=left]:top-1/2! data-[side=left]:-translate-y-1/2 data-[side=right]:left-[-5px] data-[side=right]:top-1/2! data-[side=right]:-translate-y-1/2 data-[side=top]:bottom-[-5px]',
				className
			)}
			{...props}
		/>
	)
}

function TooltipContent({
	className,
	sideOffset = 7,
	side = 'top',
	align = 'center',
	alignOffset = 0,
	children,
	showArrow = true,
	wrap = false,
	size = 'default',
	...props
}: TooltipPrimitive.Popup.Props &
	Pick<
		TooltipPrimitive.Positioner.Props,
		'align' | 'alignOffset' | 'side' | 'sideOffset'
	> & {
		showArrow?: boolean
		wrap?: boolean
		/** `rich` is a multi-line card (title + meta); ported from the playground's audit-ui tooltip. */
		size?: 'default' | 'rich'
	}) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				className='isolate z-[100]'>
				<TooltipPrimitive.Popup
					role='tooltip'
					data-slot='tooltip-content'
					data-overlay='true'
					data-size={size}
					className={cn(
						'z-[100] w-fit min-w-fit origin-(--transform-origin) rounded-md bg-default text-xs leading-4 font-normal text-default-foreground shadow-sm data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:duration-(--duration-micro)',
						size === 'rich'
							? 'max-w-sm px-3 py-3 text-left whitespace-normal'
							: [
									'px-3 py-1.5 text-center whitespace-nowrap',
									wrap && 'max-w-80 min-w-0 text-left whitespace-normal'
								],
						className
					)}
					{...props}>
					{children}
					{showArrow ? <TooltipArrow /> : null}
				</TooltipPrimitive.Popup>
			</TooltipPrimitive.Positioner>
		</TooltipPrimitive.Portal>
	)
}

export { Tooltip, TooltipArrow, TooltipContent, TooltipProvider, TooltipTrigger }
