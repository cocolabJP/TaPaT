import { describe, expect, it } from 'vitest'

import type { ImageItem, ImageStatus } from '../types/project'
import { findNextPendingImageId } from './imageNavigation'

function makeImage(id: number, status: ImageStatus): ImageItem {
  return {
    id,
    storage_path_id: 1,
    filename: `${id}.jpg`,
    relative_path: `images/${id}.jpg`,
    width: 100,
    height: 100,
    status,
    created_at: '2026-01-01T00:00:00+00:00',
    updated_at: '2026-01-01T00:00:00+00:00',
  }
}

describe('findNextPendingImageId', () => {
  it('returns the next non-done image after the current one', () => {
    const images = [makeImage(1, 'done'), makeImage(2, 'unannotated'), makeImage(3, 'in_progress')]
    expect(findNextPendingImageId(images, 2)).toBe(3)
  })

  it('skips done images', () => {
    const images = [makeImage(1, 'unannotated'), makeImage(2, 'done'), makeImage(3, 'unannotated')]
    expect(findNextPendingImageId(images, 1)).toBe(3)
  })

  it('wraps around to the beginning', () => {
    const images = [makeImage(1, 'unannotated'), makeImage(2, 'done'), makeImage(3, 'done')]
    expect(findNextPendingImageId(images, 3)).toBe(1)
  })

  it('returns null when everything else is done', () => {
    const images = [makeImage(1, 'done'), makeImage(2, 'done'), makeImage(3, 'in_progress')]
    expect(findNextPendingImageId(images, 3)).toBe(null)
  })

  it('returns null when the current image is not found', () => {
    expect(findNextPendingImageId([makeImage(1, 'unannotated')], 99)).toBe(null)
  })
})
