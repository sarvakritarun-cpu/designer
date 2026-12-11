import * as React from 'react'
import { cn } from '../lib/cn'

// Static line drawings for empty states that fill a whole screen, pane or tab.
// Shapes are described in 3D and projected in 2:1 dimetric, then cropped to the drawing.

export type EmptyFigureName =
	'crawl' | 'page' | 'connect' | 'record' | 'locked' | 'found-nothing'

type Line = 'fg' | 'edge' | 'mid' | 'lo'
type Shape = {
	kind: 'shape'
	d: string
	stroke: Line | null
	fill: 'plate' | 'none' | Line
	dash: boolean
}
type Clip = { kind: 'clip'; d: string; shapes: Shape[] }
type Part = Shape | Clip
type Point = readonly [x: number, y: number, z: number]
type Style = { stroke?: Line | null; fill?: Shape['fill']; dash?: boolean }

const STROKE: Record<Line, string> = {
	fg: 'stroke-foreground',
	edge: 'stroke-illo-line-edge',
	mid: 'stroke-illo-line-mid',
	lo: 'stroke-illo-line-lo'
}
const FILL: Record<Shape['fill'], string> = {
	plate: 'fill-card',
	none: 'fill-none',
	fg: 'fill-foreground',
	edge: 'fill-illo-line-edge',
	mid: 'fill-illo-line-mid',
	lo: 'fill-illo-line-lo'
}

const round = (n: number) => Math.round(n * 10) / 10

function projector(cx: number, cy: number, scale: number) {
	const at = ([x, y, z]: Point) =>
		`${round(cx + (x - y) * scale)} ${round(cy + ((x + y) * scale) / 2 - z * scale)}`
	const shape = (points: Point[], closed: boolean, style: Style): Shape => ({
		kind: 'shape',
		d: `M${points.map(at).join('L')}${closed ? 'Z' : ''}`,
		stroke: style.stroke === undefined ? 'edge' : style.stroke,
		fill: style.fill ?? (closed ? 'plate' : 'none'),
		dash: style.dash ?? false
	})
	const poly = (points: Point[], style: Style = {}) => shape(points, true, style)
	const line = (points: Point[], style: Style = {}) => shape(points, false, style)
	// Visible faces of an axis-aligned box: right (+x), left (+y) and top.
	const box = (
		x: number,
		y: number,
		z: number,
		w: number,
		d: number,
		h: number,
		style: Style = {}
	) => [
		poly(
			[
				[x + w, y, z],
				[x + w, y + d, z],
				[x + w, y + d, z + h],
				[x + w, y, z + h]
			],
			style
		),
		poly(
			[
				[x, y + d, z],
				[x + w, y + d, z],
				[x + w, y + d, z + h],
				[x, y + d, z + h]
			],
			style
		),
		poly(
			[
				[x, y, z + h],
				[x + w, y, z + h],
				[x + w, y + d, z + h],
				[x, y + d, z + h]
			],
			style
		)
	]
	// Arc in the vertical plane y = Y, centred on (x, z).
	const arc = (
		x: number,
		Y: number,
		z: number,
		radius: number,
		from: number,
		to: number
	): Point[] =>
		Array.from({ length: 25 }, (_, i) => {
			const t = from + ((to - from) * i) / 24
			return [x + radius * Math.cos(t), Y, z + radius * Math.sin(t)] as const
		})
	// A small dot lying on a horizontal plane.
	const dot = ([x, y, z]: Point, fill: Line) =>
		poly(
			Array.from({ length: 12 }, (_, i) => {
				const t = (i / 12) * Math.PI * 2
				return [x + 1.8 * Math.cos(t), y + 1.8 * Math.sin(t), z] as const
			}),
			{ stroke: null, fill }
		)
	const ground = (x: number, y: number, w: number, d: number) =>
		poly(
			[
				[x, y, 0],
				[x + w, y, 0],
				[x + w, y + d, 0],
				[x, y + d, 0]
			],
			{ stroke: 'lo', fill: 'none', dash: true }
		)
	return { at, poly, line, box, arc, dot, ground }
}

function crawl(): Part[] {
	const g = projector(200, 112, 1.05)
	const parts: Part[] = [g.ground(-14, -14, 148, 118)]
	for (const z of [0, 30]) parts.push(...g.box(0, 0, z, 120, 90, 8))
	parts.push(...g.box(0, 0, 60, 120, 90, 8, { stroke: 'fg' }))
	for (let i = 0; i < 5; i++)
		for (let j = 0; j < 3; j++)
			parts.push(g.dot([20 + i * 20, 22 + j * 22, 68], i + j === 0 ? 'edge' : 'lo'))
	return parts
}

function page(): Part[] {
	const g = projector(176, 168, 1.05)
	const Y = 40
	const h = 132
	const face = (points: [x: number, z: number][], style: Style) =>
		g.line(
			points.map(([x, z]) => [x, Y, z] as const),
			style
		)
	const parts: Part[] = [
		g.ground(-16, 20, 152, 46),
		...g.box(0, Y - 6, 0, 120, 6, h, { stroke: 'fg' })
	]
	parts.push(
		face(
			[
				[8, h - 18],
				[112, h - 18]
			],
			{ stroke: 'lo' }
		)
	)
	for (const [x, fill] of [
		[14, 'edge'],
		[22, 'lo'],
		[30, 'lo']
	] as const)
		parts.push(g.dot([x, Y, h - 9], fill))
	parts.push(
		g.poly(
			[
				[14, Y, h - 32],
				[70, Y, h - 32],
				[70, Y, h - 42],
				[14, Y, h - 42]
			],
			{ stroke: 'lo', fill: 'none' }
		)
	)
	for (const [z, length] of [
		[h - 56, 92],
		[h - 68, 84],
		[h - 80, 92],
		[h - 92, 60]
	] as const)
		parts.push(
			face(
				[
					[14, z],
					[14 + length, z]
				],
				{ stroke: 'lo', dash: true }
			)
		)
	return parts
}

function connect(): Part[] {
	const g = projector(236, 118, 1.2)
	const parts: Part[] = [g.ground(-12, -12, 114, 160), ...g.box(0, 0, 0, 90, 40, 50)]
	parts.push(g.line(g.arc(45, 40, 25, 13, 0, Math.PI * 2), { stroke: 'mid' }))
	for (const x of [40, 50])
		parts.push(
			g.poly(
				[
					[x - 1.5, 40, 22],
					[x + 1.5, 40, 22],
					[x + 1.5, 40, 28],
					[x - 1.5, 40, 28]
				],
				{ stroke: 'lo' }
			)
		)
	for (const x of [40, 50])
		parts.push(
			g.line(
				[
					[x, 78, 25],
					[x, 56, 25]
				],
				{ stroke: 'fg' }
			)
		)
	parts.push(...g.box(30, 78, 10, 30, 24, 30, { stroke: 'fg' }))
	parts.push(
		g.line([
			[45, 102, 25],
			[45, 114, 25],
			[45, 122, 18],
			[45, 126, 6],
			[45, 132, 0],
			[45, 150, 0]
		])
	)
	return parts
}

function record(): Part[] {
	const g = projector(91, 135, 1.3)
	const parts: Part[] = [
		g.line(
			[
				[-10, 24, 0],
				[204, 24, 0]
			],
			{ stroke: 'lo' }
		)
	]
	parts.push(...g.box(140, 0, 0, 52, 4, 70, { stroke: 'lo', fill: 'none', dash: true }))
	parts.push(...g.box(70, 0, 0, 52, 4, 70, { stroke: 'mid', fill: 'none', dash: true }))
	parts.push(...g.box(0, 0, 0, 52, 4, 70, { stroke: 'fg' }))
	parts.push(
		g.line(
			[
				[8, 4, 60],
				[44, 4, 60]
			],
			{ stroke: 'mid' }
		)
	)
	for (const [z, length] of [
		[48, 36],
		[40, 30],
		[32, 36],
		[24, 22]
	] as const)
		parts.push(
			g.line(
				[
					[8, 4, z],
					[8 + length, 4, z]
				],
				{ stroke: 'lo' }
			)
		)
	for (const x of [26, 96, 166]) parts.push(g.dot([x, 24, 0], x === 26 ? 'edge' : 'lo'))
	return parts
}

function locked(): Part[] {
	const g = projector(168, 172, 1.2)
	const Y = 13
	const parts: Part[] = [
		g.ground(-14, -12, 108, 50),
		...g.box(0, 0, 0, 80, 26, 58, { stroke: 'fg' })
	]
	// The shackle stands on the top face, so it's drawn after the body.
	parts.push(
		g.poly(
			[
				[16, Y, 58],
				...g.arc(40, Y, 76, 24, Math.PI, 0),
				[64, Y, 58],
				[58, Y, 58],
				...g.arc(40, Y, 76, 18, 0, Math.PI),
				[22, Y, 58]
			],
			{ stroke: 'fg' }
		)
	)
	parts.push(g.line(g.arc(40, 26, 34, 5, 0, Math.PI * 2), { stroke: 'mid' }))
	parts.push(
		g.line(
			[
				[40, 26, 29],
				[40, 26, 20]
			],
			{ stroke: 'mid' }
		)
	)
	return parts
}

function foundNothing(): Part[] {
	const g = projector(200, 128, 1.05)
	const [w, d, h, t] = [130, 100, 30, 8]
	const opening: Point[] = [
		[t, t, h],
		[w - t, t, h],
		[w - t, d - t, h],
		[t, d - t, h]
	]
	return [
		g.ground(-14, -14, w + 28, d + 28),
		...g.box(0, 0, 0, w, d, h, { stroke: 'fg' }),
		{
			kind: 'clip',
			d: `M${opening.map(g.at).join('L')}Z`,
			shapes: [
				g.poly(
					[
						[t, t, 4],
						[w - t, t, 4],
						[w - t, d - t, 4],
						[t, d - t, 4]
					],
					{ stroke: 'lo' }
				),
				g.poly(
					[
						[t, t, 4],
						[t, d - t, 4],
						[t, d - t, h],
						[t, t, h]
					],
					{ stroke: 'lo' }
				),
				g.poly(
					[
						[t, t, 4],
						[w - t, t, 4],
						[w - t, t, h],
						[t, t, h]
					],
					{ stroke: 'lo' }
				)
			]
		},
		g.poly(opening, { fill: 'none' })
	]
}

// Every figure is drawn at one scale: 140px of height per 320 view units.
const PX_PER_UNIT = 140 / 320
const VIEW_PAD = 4

type Figure = { parts: Part[]; viewBox: string; width: number; height: number }

// Crops the view to the drawing, so spacing around a figure matches spacing around an icon.
function framed(parts: Part[]): Figure {
	const values = parts
		.flatMap((part) =>
			part.kind === 'shape' ? [part.d] : [part.d, ...part.shapes.map((shape) => shape.d)]
		)
		.flatMap((d) => d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [])
	const xs = values.filter((_, index) => index % 2 === 0)
	const ys = values.filter((_, index) => index % 2 === 1)
	const left = Math.min(...xs) - VIEW_PAD
	const top = Math.min(...ys) - VIEW_PAD
	const width = Math.max(...xs) + VIEW_PAD - left
	const height = Math.max(...ys) + VIEW_PAD - top
	return {
		parts,
		viewBox: `${round(left)} ${round(top)} ${round(width)} ${round(height)}`,
		width: round(width * PX_PER_UNIT),
		height: round(height * PX_PER_UNIT)
	}
}

const FIGURES: Record<EmptyFigureName, Figure> = {
	crawl: framed(crawl()),
	page: framed(page()),
	connect: framed(connect()),
	record: framed(record()),
	locked: framed(locked()),
	'found-nothing': framed(foundNothing())
}

function FigureShape({ shape }: { shape: Shape }) {
	return (
		<path
			d={shape.d}
			strokeDasharray={shape.dash ? '1 3' : undefined}
			className={cn(
				FILL[shape.fill],
				shape.stroke ? STROKE[shape.stroke] : 'stroke-none'
			)}
		/>
	)
}

export type EmptyFigureProps = Omit<React.ComponentProps<'svg'>, 'children'> & {
	figure: EmptyFigureName
}

function EmptyFigure({ figure, className, style, ...props }: EmptyFigureProps) {
	const clipId = React.useId()
	const { parts, viewBox, width, height } = FIGURES[figure]
	return (
		<svg
			data-slot='empty-figure'
			data-figure={figure}
			viewBox={viewBox}
			style={{ width, height, ...style }}
			aria-hidden
			strokeWidth={0.9}
			strokeLinejoin='round'
			strokeLinecap='round'
			className={cn(
				'shrink-0 overflow-visible [&_path]:[vector-effect:non-scaling-stroke]',
				className
			)}
			{...props}>
			{parts.map((part, index) =>
				part.kind === 'shape' ? (
					<FigureShape key={index} shape={part} />
				) : (
					<React.Fragment key={index}>
						<clipPath id={clipId}>
							<path d={part.d} />
						</clipPath>
						<g clipPath={`url(#${clipId})`}>
							{part.shapes.map((shape, shapeIndex) => (
								<FigureShape key={shapeIndex} shape={shape} />
							))}
						</g>
					</React.Fragment>
				)
			)}
		</svg>
	)
}

export { EmptyFigure }
