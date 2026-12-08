/** Images inside these never open the lightbox (`data-no-lightbox` is an explicit opt-out). */
const EXCLUDED_ANCESTORS = 'a, button, [data-demo], [data-no-lightbox]'

export interface LightboxSlide {
  src: string
  alt?: string
  description?: string
  width?: number
  height?: number
  srcSet?: { src: string; width: number; height: number }[]
}

export function isLightboxImage(
  target: EventTarget | null,
  container: Element,
): target is HTMLImageElement {
  return (
    target instanceof HTMLImageElement &&
    container.contains(target) &&
    Boolean(target.getAttribute('src')) &&
    !target.closest(EXCLUDED_ANCESTORS)
  )
}

/** All eligible content images, in document order. */
export function lightboxImages(container: Element): HTMLImageElement[] {
  return Array.from(container.querySelectorAll('img')).filter((img) =>
    isLightboxImage(img, container),
  )
}

/**
 * Prefers the build-time lightbox variant (`data-lightbox-*`). The already
 * loaded inline copy stays in `srcSet`, so the lightbox shows it immediately
 * and only fetches the variant when the screen or zoom level needs it.
 */
export function imageSlide(img: HTMLImageElement): LightboxSlide {
  const alt = img.alt.trim() || undefined
  const inline = img.currentSrc || img.src
  const slide: LightboxSlide = { src: inline, alt, description: alt }

  const full = img.dataset.lightboxSrc
  const width = Number(img.dataset.lightboxWidth)
  const height = Number(img.dataset.lightboxHeight)
  if (!full || !(width > 0) || !(height > 0)) return slide

  const srcSet = [{ src: full, width, height }]
  if (img.complete && img.naturalWidth > 0 && img.naturalWidth < width) {
    srcSet.push({ src: inline, width: img.naturalWidth, height: img.naturalHeight })
  }
  return { ...slide, src: full, width, height, srcSet }
}
