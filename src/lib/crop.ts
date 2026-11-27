/**
 * Maths for the circular photo cropper. Pure, so it's unit tested.
 *
 * The image is centred in a square frame of `frame` px, scaled to cover it
 * (like object-fit: cover), then zoomed by `zoom` and moved by (x, y) px.
 */

export interface CropState {
  zoom: number
  x: number
  y: number
}

export interface CropInput extends CropState {
  imageWidth: number
  imageHeight: number
  frame: number
}

export const MIN_ZOOM = 1
export const MAX_ZOOM = 4

export function coverScale(imageWidth: number, imageHeight: number, frame: number): number {
  return Math.max(frame / imageWidth, frame / imageHeight)
}

/** Keeps zoom in range and stops the image from being dragged off the frame. */
export function clampCrop(input: CropInput): CropState {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, input.zoom))
  const scale = coverScale(input.imageWidth, input.imageHeight, input.frame) * zoom
  const maxX = Math.max(0, (input.imageWidth * scale - input.frame) / 2)
  const maxY = Math.max(0, (input.imageHeight * scale - input.frame) / 2)
  const clamp = (v: number, max: number) => Math.min(max, Math.max(-max, v))
  return { zoom, x: clamp(input.x, maxX), y: clamp(input.y, maxY) }
}

/** The square of the original image that's visible inside the frame. */
export function sourceRect(input: CropInput): { sx: number; sy: number; size: number } {
  const scale = coverScale(input.imageWidth, input.imageHeight, input.frame) * input.zoom
  const size = input.frame / scale
  const centerX = input.imageWidth / 2 - input.x / scale
  const centerY = input.imageHeight / 2 - input.y / scale
  return { sx: centerX - size / 2, sy: centerY - size / 2, size }
}
