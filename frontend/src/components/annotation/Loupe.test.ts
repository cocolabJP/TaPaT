import { describe, expect, it } from 'vitest'

import { clampCropOrigin } from './Loupe'

describe('clampCropOrigin', () => {
  it('centers the crop around the cursor when away from edges', () => {
    expect(clampCropOrigin(100, 40, 400)).toBe(80)
  })

  it('clamps to 0 when the cursor is near the left/top edge', () => {
    expect(clampCropOrigin(5, 40, 400)).toBe(0)
  })

  it('clamps to the far edge when the cursor is near the right/bottom edge', () => {
    expect(clampCropOrigin(395, 40, 400)).toBe(360)
  })

  it('clamps to 0 when the crop size exceeds the image dimension', () => {
    expect(clampCropOrigin(50, 500, 400)).toBe(0)
  })
})
