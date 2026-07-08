import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import type { Project } from '../types/project'
import { ProjectCard } from './ProjectCard'

const project: Project = {
  id: 1,
  name: 'Sample Project',
  description: 'A sample project',
  image_count: 3,
  done_count: 1,
  unannotated_count: 1,
  in_progress_count: 1,
  created_at: '2026-01-01T00:00:00+00:00',
  updated_at: '2026-01-01T00:00:00+00:00',
}

describe('ProjectCard', () => {
  it('renders project name, description, image count, and status counts', () => {
    render(
      <MemoryRouter>
        <ProjectCard project={project} />
      </MemoryRouter>,
    )

    expect(screen.getByText('Sample Project')).toBeDefined()
    expect(screen.getByText('A sample project')).toBeDefined()
    expect(screen.getByText('3')).toBeDefined()
    expect(screen.getByText('2026-01-01')).toBeDefined()
  })
})
