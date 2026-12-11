import { HTMLAttributes, memo, useEffect, useState } from 'react'
import Color from 'color'
import { Plus, Star, X } from 'lucide-react'
import { cn } from '../lib/cn'
import { Button } from './button'
import { useColorPicker } from './color-picker'

export type ColorPickerPaletteProps = HTMLAttributes<HTMLDivElement> & {
	userId?: string
	onSaveUserPalette?: (colors: string[]) => void
	onSetDefaultColor?: (color: string) => void
	defaultColor?: string | null
	savedColors?: string[]
}

const defaultColors = ['#000000', '#FFFFFF', '#FF0000']

export const ColorPickerPalette = memo(
	({
		className,
		userId,
		onSaveUserPalette,
		onSetDefaultColor,
		defaultColor,
		savedColors,
		...props
	}: ColorPickerPaletteProps) => {
		const {
			hue,
			saturation,
			lightness,
			alpha,
			setHue,
			setSaturation,
			setLightness,
			setAlpha
		} = useColorPicker()
		const [customColors, setCustomColors] = useState<string[]>([])

		// Load user's saved colors on mount
		useEffect(() => {
			if (savedColors) {
				setCustomColors(savedColors)
			}
		}, [savedColors])

		const handleColorSelect = (color: string) => {
			try {
				const colorObj = Color(color)
				const [h, s, l] = colorObj.hsl().array()

				setHue(h)
				setSaturation(s)
				setLightness(l)
				setAlpha(100)
			} catch {
				console.error('Invalid color:', color)
			}
		}

		const handleAddCurrentColor = () => {
			try {
				const currentColor = Color.hsl(hue, saturation, lightness, alpha / 100)
				const hexColor = currentColor.hex()

				if (!customColors.includes(hexColor) && !defaultColors.includes(hexColor)) {
					const newCustomColors = [...customColors, hexColor]
					setCustomColors(newCustomColors)

					// Save to user's palette
					if (userId && onSaveUserPalette) {
						onSaveUserPalette(newCustomColors)
					}
				}
			} catch {
				console.error('Failed to add current color')
			}
		}

		const handleSetAsDefault = async (color: string) => {
			if (onSetDefaultColor) {
				try {
					await onSetDefaultColor(color)
					// Apply the color immediately to the color picker
					handleColorSelect(color)
				} catch (error) {
					console.error('Failed to set default color:', error)
				}
			}
		}

		const handleRemoveColor = (colorToRemove: string) => {
			const newCustomColors = customColors.filter((color) => color !== colorToRemove)
			setCustomColors(newCustomColors)

			// Save updated palette
			if (userId && onSaveUserPalette) {
				onSaveUserPalette(newCustomColors)
			}
		}

		const allColors = [...defaultColors, ...customColors]

		return (
			<div
				className={cn(
					'flex flex-wrap gap-1 p-2 border rounded-md bg-background',
					className
				)}
				{...props}>
				{allColors.map((color) => {
					const isDefaultColor = color === defaultColor
					const isCustomColor = customColors.includes(color)

					return (
						<div key={color} className='group relative'>
							<Button
								variant='outline'
								size='icon'
								className={cn(
									'h-10 w-10 rounded border border-border hover:scale-110 transition-transform',
									'p-0',
									isDefaultColor && 'ring-2 ring-yellow-400 ring-offset-1'
								)}
								style={{ backgroundColor: color }}
								onClick={() => handleColorSelect(color)}
								title={`${color}${isDefaultColor ? ' (Default)' : ''}`}></Button>
							<div className='absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none'>
								<Button
									variant='ghost'
									size='icon'
									className={cn(
										'absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-black/80 hover:bg-black shadow-md pointer-events-auto z-10',
										'hover:text-white'
									)}
									onClick={(e) => {
										e.stopPropagation()
										handleSetAsDefault(color)
									}}
									title={isDefaultColor ? 'Current Default' : 'Set as Default'}>
									<Star
										className={cn(
											'h-3 w-3',
											isDefaultColor ? 'fill-yellow-400 text-yellow-400' : 'text-white'
										)}
									/>
								</Button>
								{isCustomColor && (
									<Button
										variant='ghost'
										size='icon'
										className='absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600/90 hover:bg-red-600 shadow-md pointer-events-auto z-10 hover:text-white'
										onClick={(e) => {
											e.stopPropagation()
											handleRemoveColor(color)
										}}
										title='Remove from Palette'>
										<X className='h-3 w-3 text-white' />
									</Button>
								)}
							</div>
						</div>
					)
				})}
				<Button
					variant='outline'
					size='icon'
					className='h-10 w-10 hover:scale-110 transition-transform'
					onClick={handleAddCurrentColor}
					title='Add current color to palette'>
					<Plus className='h-4 w-4' />
				</Button>
			</div>
		)
	}
)

ColorPickerPalette.displayName = 'ColorPickerPalette'
