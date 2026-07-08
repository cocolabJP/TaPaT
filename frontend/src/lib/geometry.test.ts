import { describe, expect, it } from 'vitest'

import { applyPasteOffset, rectsIntersect } from './geometry'

describe('rectsIntersect', () => {
  it('returns true when rectangles overlap', () => {
    expect(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true)
  })

  it('returns true when one rectangle fully contains the other', () => {
    expect(rectsIntersect({ x: 0, y: 0, w: 100, h: 100 }, { x: 10, y: 10, w: 5, h: 5 })).toBe(true)
  })

  it('returns false when rectangles are separate', () => {
    expect(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 20, w: 10, h: 10 })).toBe(false)
  })

  it('returns false when rectangles only touch at an edge', () => {
    expect(rectsIntersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false)
  })
})

describe('applyPasteOffset', () => {
  it('shifts x/y by the default offset while keeping size', () => {
    expect(applyPasteOffset({ x: 10, y: 20, w: 30, h: 40 })).toEqual({ x: 30, y: 40, w: 30, h: 40 })
  })

  it('shifts by a custom offset', () => {
    expect(applyPasteOffset({ x: 0, y: 0, w: 5, h: 5 }, 5)).toEqual({ x: 5, y: 5, w: 5, h: 5 })
  })
})
