import { render, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { Header } from './Header'

describe('Header', () => {
  it('renders breadcrumbs with links except for the last item', () => {
    const { container } = render(
      <MemoryRouter>
        <Header breadcrumbs={[{ label: 'Projects', to: '/' }, { label: 'test' }]} />
      </MemoryRouter>,
    )
    const screen = within(container)

    const projectsLink = screen.getByRole('link', { name: 'Projects' })
    expect(projectsLink.getAttribute('href')).toBe('/')
    expect(screen.queryByRole('link', { name: 'test' })).toBeNull()
    expect(screen.getByText('test')).toBeDefined()
  })

  it('renders the title link to home', () => {
    const { container } = render(
      <MemoryRouter>
        <Header breadcrumbs={[{ label: 'Projects' }]} />
      </MemoryRouter>,
    )
    const screen = within(container)

    const titleLink = screen.getByRole('link', { name: 'TaPaT' })
    expect(titleLink.getAttribute('href')).toBe('/')
  })

  it('renders the right action when provided', () => {
    const { container } = render(
      <MemoryRouter>
        <Header breadcrumbs={[{ label: 'Projects' }]} rightAction={<button>新規作成</button>} />
      </MemoryRouter>,
    )
    const screen = within(container)

    expect(screen.getByRole('button', { name: '新規作成' })).toBeDefined()
  })
})
