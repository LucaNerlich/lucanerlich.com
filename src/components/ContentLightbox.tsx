import { useEffect, useState, type RefObject } from 'react'
import {
  imageSlide,
  isLightboxImage,
  lightboxImages,
  type LightboxSlide,
} from '../lib/content-images'
import { lazyComponent } from './LazyComponent'

const LOAD_ERROR_MS = 8000

const { Lazy: ImageLightbox, prefetch: prefetchLightbox } = lazyComponent(() => import('./ImageLightbox'))

interface ContentLightboxProps {
  containerRef: RefObject<HTMLElement | null>
  /** Rendered page HTML; images are re-scanned whenever it changes. */
  html: string
}

interface Gallery {
  slides: LightboxSlide[]
  index: number
}

/**
 * Turns every content image of the page into one gallery. The lightbox library
 * and its CSS load on first intent (hover, focus, or click on an image).
 */
export default function ContentLightbox({ containerRef, html }: ContentLightboxProps) {
  const [gallery, setGallery] = useState<Gallery | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (!loadFailed) return
    const timer = setTimeout(() => setLoadFailed(false), LOAD_ERROR_MS)
    return () => clearTimeout(timer)
  }, [loadFailed])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !html) return

    for (const img of lightboxImages(container)) {
      img.classList.add('lightbox-image')
      img.tabIndex = 0
      img.setAttribute('role', 'button')
      img.setAttribute('aria-haspopup', 'dialog')
      if (!img.alt.trim()) img.setAttribute('aria-label', 'Open image')
    }

    let prefetched = false
    const prefetch = (event: Event) => {
      if (prefetched || !isLightboxImage(event.target, container)) return
      prefetched = true
      prefetchLightbox()
    }

    const open = (img: HTMLImageElement) => {
      const images = lightboxImages(container)
      const index = images.indexOf(img)
      if (index < 0) return
      setLoadFailed(false)
      setGallery({ slides: images.map(imageSlide), index })
    }

    const onClick = (event: MouseEvent) => {
      const { target } = event
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !isLightboxImage(target, container)
      ) {
        return
      }
      event.preventDefault()
      open(target)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const { target } = event
      if ((event.key !== 'Enter' && event.key !== ' ') || !isLightboxImage(target, container)) {
        return
      }
      event.preventDefault()
      open(target)
    }

    container.addEventListener('click', onClick)
    container.addEventListener('keydown', onKeyDown)
    container.addEventListener('pointerover', prefetch)
    container.addEventListener('focusin', prefetch)
    return () => {
      container.removeEventListener('click', onClick)
      container.removeEventListener('keydown', onKeyDown)
      container.removeEventListener('pointerover', prefetch)
      container.removeEventListener('focusin', prefetch)
    }
  }, [containerRef, html])

  return (
    <>
      {/* Always mounted, so screen readers announce the message when it appears. */}
      <div className="lightbox-status" role="alert">
        {loadFailed && (
          <p className="lightbox-status-message">
            The image viewer couldn't be loaded. Check your connection and try again.
          </p>
        )}
      </div>
      {gallery && (
        <ImageLightbox
          props={{ ...gallery, onClose: () => setGallery(null) }}
          onError={() => {
            setGallery(null)
            setLoadFailed(true)
          }}
        />
      )}
    </>
  )
}
