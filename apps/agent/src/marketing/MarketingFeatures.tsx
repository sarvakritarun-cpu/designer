import drawDark from "./images/draw-dark.webp"
import drawLight from "./images/draw-light.webp"
import exportDark from "./images/export-dark.webp"
import exportLight from "./images/export-light.webp"
import panelDark from "./images/panel-dark.webp"
import panelLight from "./images/panel-light.webp"
import photosDark from "./images/photos-dark.webp"
import photosLight from "./images/photos-light.webp"
import sizesDark from "./images/sizes-dark.webp"
import sizesLight from "./images/sizes-light.webp"
import { ThemedImage } from "./ThemedImage"

const TOOLS = [
  {
    alt: "The toolbar above a canvas with a star selected",
    body: "Frames, shapes, the pen, and text sit in one toolbar at the top of the canvas.",
    dark: drawDark,
    light: drawLight,
    title: "Draw on an open canvas",
  },
  {
    alt: "The side panel showing a headline’s font, size, weight, and alignment",
    body: "Select a layer to change its size, alignment, type, colors, and borders in one panel.",
    dark: panelDark,
    light: panelLight,
    title: "Adjust every detail",
  },
  {
    alt: "Export settings for a thumbnail, as a PNG and an SVG",
    body: "Save a frame as a PNG, JPG, WebP, SVG, or PDF, at the scale you choose.",
    dark: exportDark,
    light: exportLight,
    title: "Export the file you need",
  },
] as const

const SPOTLIGHTS = [
  {
    alt: "A story, a thumbnail, and a square post side by side on one canvas",
    body: "Lay out a story, a thumbnail, and a square post side by side so they match. Then select the frames and export each one as its own image.",
    dark: sizesDark,
    light: sizesLight,
    title: "Design every size together",
  },
  {
    alt: "A photo selected inside a thumbnail design",
    body: "Drag pictures onto the canvas or paste them in. Resize them, round their corners, and place them with the rest of your layers.",
    dark: photosDark,
    light: photosLight,
    title: "Bring your own photos",
  },
] as const

export function MarketingFeatures() {
  return (
    <section className="mk-section" id="features">
      <div className="mk-container">
        <h2 className="mk-headline max-w-[18ch]">
          The tools you need to make a graphic
        </h2>

        <div className="mk-frame mt-12 grid bg-transparent! md:mt-16 lg:grid-cols-3">
          {TOOLS.map(({ alt, body, dark, light, title }, index) => (
            <article
              className="mk-line border-b last:border-b-0 lg:border-r lg:border-b-0 lg:last:border-r-0"
              key={title}
            >
              <ThemedImage
                alt={alt}
                className="mk-fade h-auto w-full"
                dark={dark}
                light={light}
                sizes="(min-width: 64rem) 427px, 100vw"
              />
              <div className="px-6 pt-2 pb-8 lg:px-8">
                <p aria-hidden="true" className="mk-index">
                  0{index + 1}
                </p>
                <h3 className="mk-label mt-3">{title}</h3>
                <p className="mk-body mt-2 max-w-[44ch]">{body}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-(--mk-section) grid gap-y-(--mk-section)">
          {SPOTLIGHTS.map(({ alt, body, dark, light, title }, index) => (
            <article
              className="grid items-center gap-x-18 gap-y-8 lg:grid-cols-[26rem_minmax(0,1fr)] lg:data-[flip=true]:grid-cols-[minmax(0,1fr)_26rem]"
              data-flip={index % 2 === 1}
              key={title}
            >
              <div className={index % 2 === 1 ? "lg:order-2" : ""}>
                <h3 className="mk-title">{title}</h3>
                <p className="mk-lead mt-5">{body}</p>
              </div>
              <div className="mk-frame">
                <ThemedImage
                  alt={alt}
                  className="h-auto w-full"
                  dark={dark}
                  light={light}
                  sizes="(min-width: 64rem) 790px, 100vw"
                />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
