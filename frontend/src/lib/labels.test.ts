import { describe, expect, it } from 'vitest'

import { DETERIORATION_META, deteriorationColors } from './labels'

describe('deteriorationColors', () => {
  it('returns the normal color for a normal box', () => {
    expect(deteriorationColors(['normal'])).toEqual([DETERIORATION_META.normal.color])
  })

  it('orders colors canonically regardless of input order', () => {
    expect(deteriorationColors(['worn-out', 'cracked'])).toEqual([
      DETERIORATION_META.cracked.color,
      DETERIORATION_META['worn-out'].color,
    ])
  })

  it('returns an empty array for no deteriorations', () => {
    expect(deteriorationColors([])).toEqual([])
  })

  it('assigns a distinct color to every deterioration', () => {
    const colors = Object.values(DETERIORATION_META).map((meta) => meta.color)
    expect(new Set(colors).size).toBe(colors.length)
  })
})
