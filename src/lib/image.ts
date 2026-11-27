import { sourceRect, type CropInput } from './crop'

export interface LoadedImage {
  /** Downscaled copy, small enough to move around smoothly on a phone. */
  canvas: HTMLCanvasElement
  /** The same image as a URL for <img>. */
  url: string
  width: number
  height: number
}

const MAX_SIDE = 1600
export const PHOTO_SIZE = 320

/** Reads a picked photo. Rotation from the camera is applied by the browser. */
export async function loadImageFile(file: File): Promise<LoadedImage> {
  if (!file.type.startsWith('image/')) throw new Error("That file isn't a photo.")
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = objectUrl
    await img.decode()
    const ratio = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.round(img.naturalWidth * ratio)
    const height = Math.round(img.naturalHeight * ratio)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("That photo couldn't be opened.")
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, width, height)
    return { canvas, url: canvas.toDataURL('image/jpeg', 0.9), width, height }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** Cuts out the visible square as a small JPEG (about 15–30 KB) for storing. */
export function exportCrop(image: LoadedImage, crop: Omit<CropInput, 'imageWidth' | 'imageHeight'>): string {
  const { sx, sy, size } = sourceRect({ ...crop, imageWidth: image.width, imageHeight: image.height })
  const out = document.createElement('canvas')
  out.width = PHOTO_SIZE
  out.height = PHOTO_SIZE
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error("That photo couldn't be saved.")
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image.canvas, sx, sy, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
  return out.toDataURL('image/jpeg', 0.85)
}
