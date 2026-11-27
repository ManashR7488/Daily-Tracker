import { ZoomIn, ZoomOut } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { MAX_ZOOM, MIN_ZOOM, clampCrop, coverScale, type CropState } from '../lib/crop'
import { exportCrop, type LoadedImage } from '../lib/image'
import { Button } from './ui'

/** Drag to move, pinch / scroll / slider to zoom, inside a circle like the final avatar. */
export function PhotoCropper({ image, onDone }: { image: LoadedImage; onDone: (photo: string) => void }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState(0)
  const [crop, setCrop] = useState<CropState>({ zoom: 1, x: 0, y: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)

  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setFrame(el.clientWidth))
    observer.observe(el)
    setFrame(el.clientWidth)
    return () => observer.disconnect()
  }, [])

  const apply = (change: (c: CropState) => CropState) =>
    setCrop((c) => clampCrop({ ...change(c), imageWidth: image.width, imageHeight: image.height, frame }))

  const distance = () => {
    const [a, b] = [...pointers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  const onPointerDown = (e: PointerEvent) => {
    try {
      // Keep receiving moves when the finger slides outside the frame.
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // The pointer was already released; nothing to capture.
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) pinch.current = { distance: distance(), zoom: crop.zoom }
  }

  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      const dx = e.clientX - prev.x
      const dy = e.clientY - prev.y
      apply((c) => ({ ...c, x: c.x + dx, y: c.y + dy }))
    } else if (pointers.current.size === 2 && pinch.current) {
      const start = pinch.current
      const ratio = distance() / start.distance
      apply((c) => ({ ...c, zoom: start.zoom * ratio }))
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  const scale = frame ? coverScale(image.width, image.height, frame) * crop.zoom : 0

  return (
    <div className="flex flex-col items-center">
      <div
        ref={frameRef}
        className="relative aspect-square w-full max-w-[300px] cursor-grab touch-none overflow-hidden rounded-[28px] bg-black select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => apply((c) => ({ ...c, zoom: c.zoom * (1 - e.deltaY * 0.0015) }))}
      >
        {frame > 0 && (
          <img
            src={image.url}
            alt=""
            draggable={false}
            className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            style={{
              width: image.width,
              height: image.height,
              transform: `translate(-50%, -50%) translate(${crop.x}px, ${crop.y}px) scale(${scale})`,
            }}
          />
        )}
        {/* Dim everything outside the circle the avatar will show. */}
        <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.55)] ring-2 ring-white/80" />
      </div>

      <p className="mt-3 text-[13px] text-muted">Drag to move. Pinch or use the slider to zoom.</p>

      <div className="mt-3 flex w-full max-w-[300px] items-center gap-3">
        <ZoomOut className="size-5 shrink-0 text-muted" aria-hidden="true" />
        <input
          type="range"
          aria-label="Zoom"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={(e) => {
            const zoom = Number(e.target.value)
            apply((c) => ({ ...c, zoom }))
          }}
          className="h-8 flex-1 accent-primary"
        />
        <ZoomIn className="size-5 shrink-0 text-muted" aria-hidden="true" />
      </div>

      <Button className="mt-5 w-full" onClick={() => onDone(exportCrop(image, { frame, ...crop }))}>
        Use photo
      </Button>
    </div>
  )
}
