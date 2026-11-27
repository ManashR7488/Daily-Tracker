import { describe, expect, it } from 'vitest'
import { clampCrop, coverScale, sourceRect } from './crop'

// A landscape phone photo shown in a 300px frame.
const photo = { imageWidth: 4000, imageHeight: 3000, frame: 300 }

describe('coverScale', () => {
  it('fills the frame with the shorter side', () => {
    expect(coverScale(4000, 3000, 300)).toBeCloseTo(0.1)
    expect(coverScale(3000, 4000, 300)).toBeCloseTo(0.1)
  })
})

describe('sourceRect', () => {
  it('takes the centre square when not moved or zoomed', () => {
    const r = sourceRect({ ...photo, zoom: 1, x: 0, y: 0 })
    expect(r.size).toBeCloseTo(3000)
    expect(r.sx).toBeCloseTo(500)
    expect(r.sy).toBeCloseTo(0)
  })

  it('takes a smaller square when zoomed in', () => {
    const r = sourceRect({ ...photo, zoom: 2, x: 0, y: 0 })
    expect(r.size).toBeCloseTo(1500)
    expect(r.sx).toBeCloseTo(1250)
    expect(r.sy).toBeCloseTo(750)
  })

  it('moving the image right shows more of its left side', () => {
    const r = sourceRect({ ...photo, zoom: 1, x: 50, y: 0 })
    expect(r.sx).toBeCloseTo(0)
  })
})

describe('clampCrop', () => {
  it('keeps zoom between 1x and 4x', () => {
    expect(clampCrop({ ...photo, zoom: 0.2, x: 0, y: 0 }).zoom).toBe(1)
    expect(clampCrop({ ...photo, zoom: 9, x: 0, y: 0 }).zoom).toBe(4)
  })

  it('never lets the image leave the frame', () => {
    const c = clampCrop({ ...photo, zoom: 1, x: 999, y: 999 })
    expect(c.x).toBeCloseTo(50)
    expect(c.y).toBeCloseTo(0)
    const r = sourceRect({ ...photo, ...c })
    expect(r.sx).toBeGreaterThanOrEqual(-0.001)
    expect(r.sy).toBeGreaterThanOrEqual(-0.001)
    expect(r.sx + r.size).toBeLessThanOrEqual(photo.imageWidth + 0.001)
  })

  it('allows more movement when zoomed in', () => {
    const c = clampCrop({ ...photo, zoom: 2, x: -999, y: -999 })
    expect(c.x).toBeCloseTo(-250)
    expect(c.y).toBeCloseTo(-150)
  })
})
