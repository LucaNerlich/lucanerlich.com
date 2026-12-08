import Lightbox from 'yet-another-react-lightbox'
import Captions from 'yet-another-react-lightbox/plugins/captions'
import Counter from 'yet-another-react-lightbox/plugins/counter'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/captions.css'
import 'yet-another-react-lightbox/plugins/counter.css'
import '../styles/lightbox.css'
import type { LightboxSlide } from '../lib/content-images'

interface ImageLightboxProps {
  slides: LightboxSlide[]
  index: number
  /** Called after the close animation; unmount the lightbox then. */
  onClose: () => void
}

const hidden = () => null

/** Lazy chunk: the only module that imports the lightbox library and its CSS. */
export default function ImageLightbox({ slides, index, onClose }: ImageLightboxProps) {
  const single = slides.length < 2

  return (
    <Lightbox
      open
      close={onClose}
      slides={slides}
      index={index}
      className="docs-lightbox"
      plugins={single ? [Captions, Zoom] : [Captions, Counter, Zoom]}
      carousel={{ finite: single, padding: '24px' }}
      controller={{ closeOnBackdropClick: true }}
      captions={{ descriptionTextAlign: 'center', descriptionMaxLines: 3 }}
      zoom={{ maxZoomPixelRatio: 2, scrollToZoom: true }}
      render={single ? { buttonPrev: hidden, buttonNext: hidden } : undefined}
    />
  )
}
