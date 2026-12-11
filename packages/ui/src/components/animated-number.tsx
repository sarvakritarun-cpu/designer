'use client'

import type { ComponentProps, ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { blurs, distances, durations, easings } from '../lib/animation'
import { cn } from '../lib/cn'

export type AnimatedNumberProps = ComponentProps<'span'> & {
	value: number | string
	format?: (value: number) => string
	prefix?: ReactNode
	suffix?: ReactNode
}

const digitTransition = {
	duration: durations.verySlow,
	ease: easings.bounce
} as const
const digitOffset = distances.base
const digitBlur = `blur(${blurs.small}px)`

export function AnimatedNumber({
	value,
	format,
	prefix,
	suffix,
	className,
	...props
}: AnimatedNumberProps) {
	const reduceMotion = useReducedMotion()
	const displayValue = typeof value === 'number' && format ? format(value) : String(value)
	const chars = displayValue.split('').map((char) => (char === ' ' ? '\u00A0' : char))

	return (
		<span
			data-slot='animated-number'
			className={cn('inline-flex items-baseline tabular-nums', className)}
			{...props}>
			{prefix}
			{chars.map((char, index) => (
				<span key={index} className='relative inline-flex justify-center'>
					<AnimatePresence mode='popLayout' initial={false}>
						<motion.span
							key={char}
							initial={
								reduceMotion ? false : { y: digitOffset, opacity: 0, filter: digitBlur }
							}
							animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
							exit={
								reduceMotion
									? undefined
									: { y: -digitOffset, opacity: 0, filter: digitBlur }
							}
							transition={digitTransition}
							className='inline-block'>
							{char}
						</motion.span>
					</AnimatePresence>
				</span>
			))}
			{suffix}
		</span>
	)
}
