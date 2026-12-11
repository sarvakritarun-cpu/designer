import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useAnimationGating } from '../hooks/use-animation-gating'
import { easings } from '../lib/animation'
import { cn } from '../lib/cn'

type AnimatedPreviewProps = {
	items: Array<(isRevealed: boolean) => React.ReactNode>
	className?: string
}

const INACTIVE_SCALE = 0.88
const INACTIVE_OPACITY = 0.8
const REVEAL_DELAY_MS = 1500
const ADVANCE_INTERVAL_MS = 2500
const SLIDE_DURATION = 1
const GAP_PX = 16

const slideTransition = {
	duration: SLIDE_DURATION,
	ease: easings.smoothOut
}

const GRADIENT_MASK =
	'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)'

function wrap(i: number, length: number) {
	return ((i % length) + length) % length
}

const blurTransition = { duration: 0.5, ease: easings.smoothOut }

export function PreviewCardReveal({
	isRevealed,
	skeleton,
	children,
	className
}: {
	isRevealed: boolean
	skeleton: React.ReactNode
	children: React.ReactNode
	className?: string
}) {
	return (
		<div className={cn('relative', className)}>
			<motion.div
				className='absolute inset-0'
				initial={false}
				animate={{
					opacity: isRevealed ? 0 : 1,
					filter: isRevealed ? 'blur(4px)' : 'blur(0px)'
				}}
				transition={blurTransition}>
				{skeleton}
			</motion.div>
			<motion.div
				initial={false}
				animate={{
					opacity: isRevealed ? 1 : 0,
					filter: isRevealed ? 'blur(0px)' : 'blur(4px)'
				}}
				transition={blurTransition}>
				{children}
			</motion.div>
		</div>
	)
}

export function EmptyStateAnimatedPreview({ items, className }: AnimatedPreviewProps) {
	const reducedMotion = useReducedMotion()

	const [centerIndex, setCenterIndex] = React.useState(0)
	const [revealedSet, setRevealedSet] = React.useState<Set<number>>(() => new Set())
	const [cardWidth, setCardWidth] = React.useState(0)
	const containerRef = React.useRef<HTMLDivElement>(null)
	const measureRef = React.useRef<HTMLDivElement>(null)
	const isActive = useAnimationGating(containerRef)

	const itemCount = items.length

	React.useLayoutEffect(() => {
		if (measureRef.current) setCardWidth(measureRef.current.offsetWidth)
	}, [])

	React.useEffect(() => {
		if (!isActive || itemCount < 3 || cardWidth === 0) return

		const revealTimer = setTimeout(() => {
			setRevealedSet((prev) => new Set(prev).add(centerIndex))
		}, REVEAL_DELAY_MS)

		const advanceTimer = setTimeout(() => {
			const exitingIndex = wrap(centerIndex - 1, itemCount)
			setRevealedSet((prev) => {
				const next = new Set(prev)
				next.delete(exitingIndex)
				return next
			})
			setCenterIndex((prev) => (prev + 1) % itemCount)
		}, ADVANCE_INTERVAL_MS)

		return () => {
			clearTimeout(revealTimer)
			clearTimeout(advanceTimer)
		}
	}, [isActive, centerIndex, itemCount, cardWidth])

	if (reducedMotion) {
		return (
			<div
				ref={containerRef}
				className={cn('flex items-center justify-center', className)}>
				<div className='w-full max-w-xs'>{items[0](true)}</div>
			</div>
		)
	}

	if (itemCount < 3) return null

	function getSlotOffset(itemIndex: number): number {
		let offset = itemIndex - centerIndex
		const half = Math.floor(itemCount / 2)
		if (offset > half) offset -= itemCount
		if (offset < -half) offset += itemCount
		return offset
	}

	return (
		<div
			ref={containerRef}
			className={cn('w-full relative overflow-hidden py-6 -my-2', className)}
			style={{
				maskImage: GRADIENT_MASK,
				WebkitMaskImage: GRADIENT_MASK
			}}>
			<div className='relative flex w-full items-center justify-center'>
				{cardWidth === 0 ? (
					<div ref={measureRef} className='flex-shrink-0 invisible'>
						{items[0](false)}
					</div>
				) : (
					items.map((item, itemIndex) => {
						const offset = getSlotOffset(itemIndex)
						const isCenter = offset === 0
						const isVisible = offset >= -1 && offset <= 1
						const isRevealed = revealedSet.has(itemIndex)
						const x = offset * (cardWidth + GAP_PX)

						return (
							<motion.div
								key={itemIndex}
								className='flex-shrink-0'
								initial={false}
								style={{
									position: itemIndex === 0 ? 'relative' : 'absolute'
								}}
								animate={{
									x,
									opacity: isVisible ? (isCenter ? 1 : INACTIVE_OPACITY) : 0,
									scale: isCenter ? 1 : INACTIVE_SCALE
								}}
								transition={slideTransition}>
								<div
									className={cn(
										'rounded-lg transition-shadow duration-300',
										isCenter && 'shadow-lg ring-1 ring-border/50'
									)}>
									{item(isRevealed)}
								</div>
							</motion.div>
						)
					})
				)}
			</div>
		</div>
	)
}
