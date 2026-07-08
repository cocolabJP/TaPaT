import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ImageStatusBadge } from './ImageStatusBadge'

describe('ImageStatusBadge', () => {
  it.each([
    ['unannotated', '未着手'],
    ['in_progress', '作業中'],
    ['done', '完了'],
  ] as const)('renders the label for status %s', (status, label) => {
    render(<ImageStatusBadge status={status} />)
    expect(screen.getByText(label)).toBeDefined()
  })
})
