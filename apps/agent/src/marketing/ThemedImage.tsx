import Image, { type StaticImageData } from "next/image"

/**
 * A picture with a light and a dark version. Both stay lazy, even above the
 * fold: the browser then skips the one its theme hides.
 */
export function ThemedImage({
  alt,
  className = "",
  dark,
  light,
  priority = false,
  sizes,
}: {
  alt: string
  className?: string
  dark: StaticImageData
  light: StaticImageData
  priority?: boolean
  sizes: string
}) {
  const shared = {
    fetchPriority: priority ? ("high" as const) : undefined,
    loading: "lazy" as const,
    sizes,
  }

  return (
    <>
      <Image
        {...shared}
        alt={alt}
        className={`mk-light-only ${className}`}
        src={light}
      />
      <Image
        {...shared}
        alt={alt}
        className={`mk-dark-only ${className}`}
        src={dark}
      />
    </>
  )
}
