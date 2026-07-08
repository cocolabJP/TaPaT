import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { ImageItem } from '../types/project'
import { ProjectProgressBar } from './ProjectProgressBar'

function makeImage(id: number, status: ImageItem['status']): ImageItem {
  return {
    id,
    storage_path_id: 1,
    filename: `${id}.jpg`,
    relative_path: `images/${id}.jpg`,
    width: 10,
    height: 10,
    status,
    created_at: '2026-01-01T00:00:00+00:00',
    updated_at: '2026-01-01T00:00:00+00:00',
  }
}

describe('ProjectProgressBar', () => {
  it('shows the count of done images out of the total', () => {
    const images = [makeImage(1, 'done'), makeImage(2, 'unannotated'), makeImage(3, 'done')]

    render(<ProjectProgressBar images={images} />)

    expect(screen.getByText('2 / 3 完了')).toBeDefined()
  })

  it('shows 0 / 0 when there are no images', () => {
    render(<ProjectProgressBar images={[]} />)

    expect(screen.getByText('0 / 0 完了')).toBeDefined()
  })
})
