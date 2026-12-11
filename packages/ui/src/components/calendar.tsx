/**
 * Redesigned Calendar (Figma UI Refresh).
 *
 * Separate from `src/components/ui/calendar.tsx` because the refresh changes
 * the calendar shell, cell size scale, selected/range color tokens, dropdown
 * styling, and custom day-cell layout. The existing component remains stable
 * for current consumers while this version can be adopted incrementally.
 */
import * as React from 'react'
import { addDays, isSameDay, startOfDay } from 'date-fns'
import {
	ChevronDownIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	ClockIcon
} from 'lucide-react'
import {
	type DayButton,
	DayPicker,
	type Locale,
	getDefaultClassNames
} from 'react-day-picker'
import { cn } from '../lib/cn'
import { Button, buttonVariants } from './button'
import { Input } from './input'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

type CalendarSize = 'default' | 'md' | 'lg'
type CalendarCellSize = CalendarSize | number

type CalendarProps = React.ComponentProps<typeof DayPicker> & {
	buttonVariant?: React.ComponentProps<typeof Button>['variant']
	size?: CalendarSize
	cellSize?: CalendarCellSize
	dayContent?: (day: Date) => React.ReactNode
	dayDescription?: (day: Date) => string | undefined
	dayIndicator?: (day: Date) => React.ReactNode
	dayTooltip?: (day: Date) => React.ReactNode
}

type CalendarQuickDatePreset = {
	label: string
	getValue: () => Date
}

type EnhancedDatePickerProps = Omit<
	CalendarProps,
	'mode' | 'selected' | 'onSelect' | 'month' | 'onMonthChange' | 'required'
> & {
	selected?: Date
	defaultSelected?: Date
	onSelect?: (date: Date | undefined) => void
	month?: Date
	defaultMonth?: Date
	onMonthChange?: (date: Date) => void
	quickPresets?: CalendarQuickDatePreset[]
	presetGroupClassName?: string
	presetButtonClassName?: string
}

const CELL_SIZE_BY_VARIANT = {
	default: 28,
	md: 38,
	lg: 48
} satisfies Record<CalendarSize, number>

const DEFAULT_QUICK_DATE_PRESETS: CalendarQuickDatePreset[] = [
	{
		label: 'Today',
		getValue: () => startOfDay(new Date())
	},
	{
		label: 'Tomorrow',
		getValue: () => addDays(startOfDay(new Date()), 1)
	},
	{
		label: 'In 3 days',
		getValue: () => addDays(startOfDay(new Date()), 3)
	},
	{
		label: 'In a week',
		getValue: () => addDays(startOfDay(new Date()), 7)
	},
	{
		label: 'In 2 weeks',
		getValue: () => addDays(startOfDay(new Date()), 14)
	}
]

function getCalendarSize(cellSize: CalendarCellSize | undefined, fallback: CalendarSize) {
	if (!cellSize || typeof cellSize === 'number') return fallback

	return cellSize
}

function getCalendarCellSize(cellSize: CalendarCellSize | undefined) {
	if (!cellSize) return undefined

	return typeof cellSize === 'number' ? cellSize : CELL_SIZE_BY_VARIANT[cellSize]
}

function getMatchingQuickPreset(
	selected: Date | undefined,
	quickPresets: CalendarQuickDatePreset[]
) {
	if (!selected) return null

	const selectedDay = startOfDay(selected)
	const matchingPreset = quickPresets.find((preset) =>
		isSameDay(startOfDay(preset.getValue()), selectedDay)
	)

	return matchingPreset?.label ?? null
}

function Calendar({
	className,
	classNames,
	showOutsideDays = true,
	captionLayout = 'label',
	buttonVariant = 'ghost',
	size = 'default',
	cellSize,
	dayContent,
	dayDescription,
	dayIndicator,
	dayTooltip,
	style,
	locale,
	formatters,
	components,
	...props
}: CalendarProps) {
	const defaultClassNames = getDefaultClassNames()
	const resolvedSize = getCalendarSize(cellSize, size)
	const resolvedCellSize = getCalendarCellSize(cellSize)
	const actualCellSize = resolvedCellSize ?? CELL_SIZE_BY_VARIANT[resolvedSize]
	const selectedRowStartClass = props.showWeekNumber
		? '[&:nth-child(2)[data-selected=true]]:rounded-l-(--cell-radius) [&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)'
		: '[&:first-child[data-selected=true]]:rounded-l-(--cell-radius) [&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)'
	const selectedRowEndClass =
		'[&:last-child[data-selected=true]]:rounded-r-(--cell-radius) [&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)'
	const cssVars = {
		'--cell-size': `${actualCellSize}px`,
		'--month-width': `${actualCellSize * 7}px`,
		'--week-number-month-width': `${actualCellSize * 7 + 32}px`,
		...style
	} as React.CSSProperties

	return (
		<DayPicker
			showOutsideDays={showOutsideDays}
			className={cn(
				// No border, radius or background of its own: a calendar always opens
				// inside a popover or a frame panel, and that container is the surface.
				// Drawing a second box here is what produced a transparent popover in one
				// consumer and a doubled border in another.
				'group/calendar w-fit p-2 text-sm [--cell-radius:var(--radius-lg)] [--cell-size:--spacing(7)] data-[size=lg]:[--cell-radius:var(--radius-md)] data-[size=lg]:[--cell-size:--spacing(12)] data-[size=md]:[--cell-size:38px]',
				props.showWeekNumber && 'rounded-xl',
				String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
				String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
				className
			)}
			style={cssVars}
			data-size={resolvedSize}
			captionLayout={captionLayout}
			locale={locale}
			formatters={{
				formatMonthDropdown: (date) =>
					date.toLocaleString(locale?.code, { month: 'short' }),
				...formatters
			}}
			classNames={{
				root: cn(defaultClassNames.root),
				months: cn(
					'relative flex w-fit flex-col gap-4 md:flex-row',
					resolvedSize === 'lg' ? 'md:gap-6' : 'md:gap-4',
					defaultClassNames.months
				),
				month: cn(
					'flex flex-col gap-4',
					props.showWeekNumber ? 'w-(--week-number-month-width)' : 'w-(--month-width)',
					defaultClassNames.month
				),
				nav: cn(
					'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
					defaultClassNames.nav
				),
				button_previous: cn(
					buttonVariants({
						variant: buttonVariant,
						size: resolvedSize === 'lg' ? 'icon-lg' : 'icon-sm'
					}),
					'size-(--cell-size) p-0 select-none aria-disabled:opacity-50',
					resolvedSize !== 'lg' && 'size-7',
					defaultClassNames.button_previous
				),
				button_next: cn(
					buttonVariants({
						variant: buttonVariant,
						size: resolvedSize === 'lg' ? 'icon-lg' : 'icon-sm'
					}),
					'size-(--cell-size) p-0 select-none aria-disabled:opacity-50',
					resolvedSize !== 'lg' && 'size-7',
					defaultClassNames.button_next
				),
				month_caption: cn(
					'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
					defaultClassNames.month_caption
				),
				dropdowns: cn(
					'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-normal',
					defaultClassNames.dropdowns
				),
				dropdown_root: cn(
					'relative h-6 rounded-md border border-input bg-light hover:bg-muted pl-1.5 pr-1',
					defaultClassNames.dropdown_root
				),
				dropdown: cn(
					'absolute inset-0 cursor-pointer bg-popover opacity-0',
					defaultClassNames.dropdown
				),
				caption_label: cn(
					'font-medium text-foreground select-none',
					captionLayout === 'label'
						? 'text-sm leading-[18px]'
						: "flex h-6 items-center gap-1 rounded-md text-sm leading-[18px] [&>svg]:text-muted-foreground [&>svg:not([class*='size-'])]:size-3.5",
					defaultClassNames.caption_label
				),
				table: 'w-full border-collapse',
				weekdays: cn(
					'flex w-full items-center justify-between',
					defaultClassNames.weekdays
				),
				weekday: cn(
					'flex h-5 w-(--cell-size) flex-none items-center justify-center rounded-md text-xs font-normal leading-4 text-muted-foreground select-none group-data-[size=lg]/calendar:h-[21px]',
					defaultClassNames.weekday
				),
				week: cn('mt-2 flex w-full items-center justify-between', defaultClassNames.week),
				week_number_header: cn(
					'flex size-8 flex-none items-center justify-center select-none',
					defaultClassNames.week_number_header
				),
				week_number: cn(
					'flex size-8 flex-none items-center justify-center rounded-md text-sm leading-[18px] text-muted-foreground select-none',
					defaultClassNames.week_number
				),
				day: cn(
					'group/day relative size-(--cell-size) flex-none rounded-(--cell-radius) p-0 text-center select-none',
					selectedRowStartClass,
					selectedRowEndClass,
					defaultClassNames.day
				),
				range_start: cn(
					'relative isolate z-0 rounded-l-(--cell-radius) bg-accent after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-accent',
					selectedRowEndClass,
					defaultClassNames.range_start
				),
				range_middle: cn(
					'rounded-none bg-accent',
					selectedRowStartClass,
					selectedRowEndClass,
					defaultClassNames.range_middle
				),
				range_end: cn(
					'relative isolate z-0 rounded-r-(--cell-radius) bg-accent after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-accent',
					selectedRowStartClass,
					defaultClassNames.range_end
				),
				today: cn(
					'rounded-(--cell-radius) bg-accent text-card-foreground data-[selected=true]:rounded-none',
					defaultClassNames.today
				),
				outside: cn(
					'text-muted-foreground aria-selected:text-muted-foreground',
					defaultClassNames.outside
				),
				disabled: cn('text-muted-foreground opacity-50', defaultClassNames.disabled),
				hidden: cn('invisible', defaultClassNames.hidden),
				...classNames
			}}
			components={{
				Root: ({ className, rootRef, ...props }) => {
					return (
						<div data-slot='calendar' ref={rootRef} className={className} {...props} />
					)
				},
				Chevron: ({ className, orientation, ...props }) => {
					if (orientation === 'left') {
						return <ChevronLeftIcon className={cn('size-3.5', className)} {...props} />
					}

					if (orientation === 'right') {
						return <ChevronRightIcon className={cn('size-3.5', className)} {...props} />
					}

					return <ChevronDownIcon className={cn('size-3.5', className)} {...props} />
				},
				DayButton: ({ ...props }) => (
					<CalendarDayButton
						locale={locale}
						dayContent={dayContent}
						dayDescription={dayDescription}
						dayIndicator={dayIndicator}
						dayTooltip={dayTooltip}
						{...props}
					/>
				),
				WeekNumber: ({ children, ...props }) => {
					return (
						<td {...props}>
							<div className='flex size-8 items-center justify-center text-center'>
								{children}
							</div>
						</td>
					)
				},
				...components
			}}
			{...props}
		/>
	)
}

function CalendarDayButton({
	className,
	day,
	modifiers,
	locale,
	dayContent,
	dayDescription,
	dayIndicator,
	dayTooltip,
	children,
	'aria-label': ariaLabel,
	...props
}: React.ComponentProps<typeof DayButton> & {
	locale?: Partial<Locale>
	dayContent?: (day: Date) => React.ReactNode
	dayDescription?: (day: Date) => string | undefined
	dayIndicator?: (day: Date) => React.ReactNode
	dayTooltip?: (day: Date) => React.ReactNode
}) {
	const defaultClassNames = getDefaultClassNames()

	const ref = React.useRef<HTMLButtonElement>(null)
	React.useEffect(() => {
		if (modifiers.focused) ref.current?.focus()
	}, [modifiers.focused])

	const extraContent = dayContent?.(day.date)
	const description = dayDescription?.(day.date)
	const indicator = dayIndicator?.(day.date)
	const tooltip = dayTooltip?.(day.date)
	const accessibleLabel = [ariaLabel, description].filter(Boolean).join('. ')

	const button = (
		<Button
			ref={ref}
			variant='calendar'
			size='calendar'
			aria-label={accessibleLabel || undefined}
			data-day={day.date.toLocaleDateString(locale?.code)}
			data-selected-single={
				modifiers.selected &&
				!modifiers.range_start &&
				!modifiers.range_end &&
				!modifiers.range_middle
			}
			data-range-start={modifiers.range_start}
			data-range-end={modifiers.range_end}
			data-range-middle={modifiers.range_middle}
			className={cn(defaultClassNames.day, className)}
			{...props}>
			{indicator ? (
				<span
					aria-hidden
					className='pointer-events-none absolute inset-0 flex items-center justify-center'>
					{indicator}
				</span>
			) : null}
			<span className='relative z-10'>{children}</span>
			{extraContent ? (
				<span className='relative z-10 text-xs leading-none opacity-70'>
					{extraContent}
				</span>
			) : null}
		</Button>
	)

	if (!tooltip) return button

	return (
		<Tooltip>
			<TooltipTrigger render={button} />
			<TooltipContent>{tooltip}</TooltipContent>
		</Tooltip>
	)
}

function CalendarPresetGroup({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='calendar-preset-group'
			className={cn(
				'grid grid-cols-2 gap-2 overflow-hidden border border-border bg-muted/50 p-3',
				className
			)}
			{...props}
		/>
	)
}

function CalendarPresetButton({
	selected,
	className,
	...props
}: React.ComponentProps<typeof Button> & {
	selected?: boolean
}) {
	return (
		<Button
			data-slot='calendar-preset-button'
			data-selected={selected}
			variant='outline'
			size='sm'
			className={cn(
				'h-7 justify-center rounded-md border-input bg-control px-2.5 text-xs leading-4 font-medium shadow-none hover:bg-accent data-[selected=true]:border-primary data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground data-[selected=true]:hover:bg-primary',
				className
			)}
			{...props}
		/>
	)
}

function EnhancedDatePicker({
	selected,
	defaultSelected,
	onSelect,
	month,
	defaultMonth,
	onMonthChange,
	quickPresets = DEFAULT_QUICK_DATE_PRESETS,
	className,
	classNames,
	presetGroupClassName,
	presetButtonClassName,
	...props
}: EnhancedDatePickerProps) {
	const isSelectedControlled = selected !== undefined
	const isMonthControlled = month !== undefined
	const [internalSelected, setInternalSelected] = React.useState<Date | undefined>(
		defaultSelected
	)
	const [internalMonth, setInternalMonth] = React.useState<Date>(
		defaultMonth ?? selected ?? defaultSelected ?? new Date()
	)

	const selectedDate = isSelectedControlled ? selected : internalSelected
	const displayMonth = isMonthControlled ? month : internalMonth
	const selectedQuickRange = getMatchingQuickPreset(selectedDate, quickPresets)

	const handleMonthChange = (date: Date) => {
		if (!isMonthControlled) {
			setInternalMonth(date)
		}

		onMonthChange?.(date)
	}

	const handleSelect = (date: Date | undefined) => {
		if (!isSelectedControlled) {
			setInternalSelected(date)
		}

		onSelect?.(date)
	}

	const handleQuickRangeClick = (range: CalendarQuickDatePreset) => {
		const date = range.getValue()

		handleSelect(date)
		handleMonthChange(date)
	}

	return (
		<div
			data-slot='enhanced-date-picker'
			className='w-[300px] overflow-hidden rounded-xl bg-card pt-3 shadow-xs ring-1 ring-foreground/10'>
			<Calendar
				mode='single'
				size='md'
				month={displayMonth}
				onMonthChange={handleMonthChange}
				selected={selectedDate}
				onSelect={handleSelect}
				className={cn(
					'w-full rounded-b-none bg-card p-3 pt-0 pb-0 shadow-none ring-0',
					className
				)}
				classNames={{
					day: 'group/day relative flex-1 aspect-square h-full rounded-(--cell-radius) p-0 text-center select-none [&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius) [&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)',
					...classNames
				}}
				{...props}
			/>
			<CalendarPresetGroup
				className={cn(
					'mt-3 grid w-full grid-cols-6 rounded-t-none rounded-b-xl border-x-0 border-b-0',
					presetGroupClassName
				)}>
				{quickPresets.map((range, index) => (
					<CalendarPresetButton
						key={range.label}
						className={cn(index > 2 ? 'col-span-3' : 'col-span-2', presetButtonClassName)}
						selected={selectedQuickRange === range.label}
						onClick={() => handleQuickRangeClick(range)}>
						{range.label}
					</CalendarPresetButton>
				))}
			</CalendarPresetGroup>
		</div>
	)
}

function CalendarTimePresetButton({
	selected,
	className,
	...props
}: React.ComponentProps<typeof Button> & {
	selected?: boolean
}) {
	return (
		<Button
			data-slot='calendar-time-preset-button'
			data-selected={selected}
			variant='outline'
			size='sm'
			className={cn(
				'h-9 w-[108.5px] justify-center rounded-md border-input bg-control px-4 text-sm font-normal shadow-none hover:bg-accent data-[selected=true]:border-primary data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground data-[selected=true]:hover:bg-primary',
				className
			)}
			{...props}
		/>
	)
}

function CalendarTimeFields({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='calendar-time-fields'
			className={cn(
				'flex flex-col gap-5 border-t border-border bg-card px-3 pt-3 pb-3',
				className
			)}
			{...props}
		/>
	)
}

function CalendarTimeField({
	label,
	className,
	inputClassName,
	onClick,
	...props
}: Omit<React.ComponentProps<typeof Input>, 'type'> & {
	label: string
	inputClassName?: string
}) {
	const handleInputClick = (event: React.MouseEvent<HTMLInputElement>) => {
		onClick?.(event)

		if (event.defaultPrevented) return

		event.currentTarget.showPicker?.()
	}

	return (
		<div data-slot='calendar-time-field' className={cn('flex flex-col gap-2', className)}>
			<span className='block text-sm font-medium text-foreground'>{label}</span>
			<span className='relative block'>
				<ClockIcon className='pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground' />
				<Input
					type='time'
					step='1'
					className={cn(
						'h-8 cursor-pointer rounded-lg border-input bg-control pl-8 shadow-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none',
						inputClassName
					)}
					onClick={handleInputClick}
					{...props}
				/>
			</span>
		</div>
	)
}

export {
	Calendar,
	CalendarDayButton,
	EnhancedDatePicker,
	CalendarPresetButton,
	CalendarPresetGroup,
	CalendarTimeField,
	CalendarTimeFields,
	CalendarTimePresetButton,
	DEFAULT_QUICK_DATE_PRESETS
}
