import { describe, expect, it } from 'vitest'

import type { ImageItem, ImageStatus } from '../types/project'
import { groupByDirectory, sortImages } from './imageTable'

function makeImage(id: number, storagePathId: number, filename: string, status: ImageStatus = 'unannotated'): ImageItem {
  return {
    id,
    storage_path_id: storagePathId,
    filename,
    relative_path: `images/${filename}`,
    width: 100,
    height: 100,
    status,
    created_at: '2026-01-01T00:00:00+00:00',
    updated_at: '2026-01-01T00:00:00+00:00',
  }
}

const pathById = new Map([
  [1, '/data/tokyo'],
  [2, '/data/osaka'],
])

describe('sortImages', () => {
  const images = [
    makeImage(1, 1, 'b.png'),
    makeImage(2, 2, 'a.png'),
    makeImage(3, 1, 'a.png'),
    makeImage(4, 2, 'c.png'),
  ]

  it('sorts by (directory path, filename) in directory mode', () => {
    const sorted = sortImages(images, pathById, 'directory')
    // /data/osaka < /data/tokyo
    expect(sorted.map((img) => img.id)).toEqual([2, 4, 3, 1])
  })

  it('sorts by filename across directories in filename mode', () => {
    const sorted = sortImages(images, pathById, 'filename')
    expect(sorted.map((img) => img.filename)).toEqual(['a.png', 'a.png', 'b.png', 'c.png'])
  })

  it('does not mutate the input array', () => {
    const input = [...images]
    sortImages(input, pathById, 'directory')
    expect(input.map((img) => img.id)).toEqual([1, 2, 3, 4])
  })
})

describe('groupByDirectory', () => {
  it('splits a sorted list into consecutive directory groups', () => {
    const sorted = sortImages(
      [makeImage(1, 1, 'b.png'), makeImage(2, 2, 'a.png'), makeImage(3, 1, 'a.png')],
      pathById,
      'directory',
    )
    const groups = groupByDirectory(sorted)
    expect(groups.map((g) => g.storagePathId)).toEqual([2, 1])
    expect(groups.map((g) => g.images.length)).toEqual([1, 2])
  })

  it('returns an empty list for no images', () => {
    expect(groupByDirectory([])).toEqual([])
  })
})
