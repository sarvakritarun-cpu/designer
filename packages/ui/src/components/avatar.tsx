/**
 * Redesigned Avatar (Figma UI Refresh).
 *
 * Separate from `src/components/ui/avatar.tsx` because the refresh changes
 * size scale (xs 20px vs 16px, adds xl), badge treatment (green-500 status
 * dot vs bg-primary ring), group overlap (border-2 vs ring-2), and drops
 * the always-on mix-blend border overlay — all breaking for the ~6 existing
 * consumers tuned to the old look.
 *
 * App-specific `tint` prop and tinted overlay/fallback behavior are preserved
 * here so screens like GscAccountAvatar can adopt incrementally.
 */
import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar'
import { cn } from '../lib/cn'

type AvatarRootProps = AvatarPrimitive.Root.Props & {
	size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl'
	shape?: 'circle' | 'square'
	tint?: string
}

const avatarVariants = cva('group/avatar relative flex size-8 shrink-0 select-none', {
	variants: {
		shape: {
			circle: 'rounded-full',
			square: 'rounded-sm'
		}
	},
	defaultVariants: {
		shape: 'circle'
	}
})

function Avatar({
	className,
	shape = 'circle',
	size = 'default',
	tint,
	style,
	...props
}: AvatarRootProps) {
	const tintStyle = tint
		? ({ ...style, '--avatar-tint': tint } as unknown as React.CSSProperties)
		: style
	return (
		<AvatarPrimitive.Root
			data-slot='avatar'
			data-shape={shape}
			data-size={size}
			data-tinted={tint ? 'true' : undefined}
			style={tintStyle}
			className={cn(
				avatarVariants({ shape }),
				'data-[size=xs]:size-5 data-[size=sm]:size-6 data-[size=lg]:size-10 data-[size=xl]:size-12',
				tint &&
					'after:absolute after:inset-0 after:rounded-full after:border-2 after:border-[color:var(--avatar-tint)] after:opacity-35 after:mix-blend-darken data-[shape=square]:after:rounded-sm dark:after:mix-blend-lighten',
				className
			)}
			{...props}
		/>
	)
}

const avatarImageVariants = cva(
	'aspect-square size-full group-data-[shape=circle]/avatar:rounded-full group-data-[shape=square]/avatar:rounded-sm',
	{
		variants: {
			fit: {
				cover: 'object-cover',
				contain: 'object-contain'
			}
		},
		defaultVariants: {
			fit: 'cover'
		}
	}
)

type AvatarImageProps = AvatarPrimitive.Image.Props &
	VariantProps<typeof avatarImageVariants>

function AvatarImage({ className, fit = 'cover', ...props }: AvatarImageProps) {
	return (
		<AvatarPrimitive.Image
			data-slot='avatar-image'
			className={cn(avatarImageVariants({ fit }), className)}
			{...props}
		/>
	)
}

function AvatarFallback({ className, ...props }: AvatarPrimitive.Fallback.Props) {
	return (
		<AvatarPrimitive.Fallback
			data-slot='avatar-fallback'
			className={cn(
				'flex size-full items-center justify-center bg-muted text-sm text-muted-foreground group-data-[shape=circle]/avatar:rounded-full group-data-[shape=square]/avatar:rounded-sm',
				'group-data-[size=sm]/avatar:text-xs group-data-[size=xs]/avatar:text-xs',
				'group-data-[tinted=true]/avatar:bg-[color:var(--avatar-tint)] group-data-[tinted=true]/avatar:text-white group-data-[tinted=true]/avatar:font-semibold',
				'[&>svg]:text-muted-foreground',
				'group-data-[size=xl]/avatar:[&>svg]:size-5 group-data-[size=lg]/avatar:[&>svg]:size-[18px]',
				'group-data-[size=default]/avatar:[&>svg]:size-4 group-data-[size=sm]/avatar:[&>svg]:size-3.5',
				'group-data-[size=xs]/avatar:[&>svg]:size-3',
				className
			)}
			{...props}
		/>
	)
}

const avatarBadgeVariants = cva(
	'absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full border-2 border-background select-none',
	{
		variants: {
			variant: {
				default: 'bg-green-500',
				icon: 'bg-primary text-primary-foreground'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	}
)

type AvatarBadgeProps = React.ComponentProps<'span'> &
	VariantProps<typeof avatarBadgeVariants>

function AvatarBadge({ className, variant, ...props }: AvatarBadgeProps) {
	return (
		<span
			data-slot='avatar-badge'
			className={cn(
				avatarBadgeVariants({ variant }),
				'group-data-[size=xs]/avatar:size-2 group-data-[size=sm]/avatar:size-2',
				'group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2',
				'group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2',
				'group-data-[size=xl]/avatar:size-3 group-data-[size=xl]/avatar:[&>svg]:size-2',
				variant === 'default' &&
					'group-data-[size=sm]/avatar:[&>svg]:hidden group-data-[size=xs]/avatar:[&>svg]:hidden',
				className
			)}
			{...props}
		/>
	)
}

const avatarGroupVariants = cva(
	'group/avatar-group flex *:data-[slot=avatar]:border-2 *:data-[slot=avatar]:border-background',
	{
		variants: {
			overlap: {
				default: '-space-x-2',
				compact: '-space-x-1'
			}
		},
		defaultVariants: {
			overlap: 'default'
		}
	}
)

function AvatarGroup({
	className,
	overlap,
	...props
}: React.ComponentProps<'div'> & VariantProps<typeof avatarGroupVariants>) {
	return (
		<div
			data-slot='avatar-group'
			className={cn(avatarGroupVariants({ overlap }), className)}
			{...props}
		/>
	)
}

function AvatarGroupCount({ className, ...props }: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot='avatar-group-count'
			className={cn(
				'relative flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted text-sm text-muted-foreground',
				'group-has-data-[size=xs]/avatar-group:size-5 group-has-data-[size=sm]/avatar-group:size-6',
				'group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=xl]/avatar-group:size-12',
				'[&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5',
				'group-has-data-[size=sm]/avatar-group:[&>svg]:size-3 group-has-data-[size=xs]/avatar-group:[&>svg]:size-3',
				className
			)}
			{...props}
		/>
	)
}

export { Avatar, AvatarImage, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarBadge }
