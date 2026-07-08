import { describe, expect, it } from 'vitest'

import { toggleDeteriorationSet } from './useAnnotationState'

describe('toggleDeteriorationSet', () => {
  it('replaces the set with only normal when normal is toggled', () => {
    expect(toggleDeteriorationSet(['cracked', 'dirty'], 'normal')).toEqual(['normal'])
  })

  it('adds a non-normal label and drops normal', () => {
    expect(toggleDeteriorationSet(['normal'], 'cracked')).toEqual(['cracked'])
  })

  it('removes a label already present', () => {
    expect(toggleDeteriorationSet(['cracked', 'dirty'], 'cracked')).toEqual(['dirty'])
  })

  it('falls back to normal when the last non-normal label is removed', () => {
    expect(toggleDeteriorationSet(['cracked'], 'cracked')).toEqual(['normal'])
  })
})
