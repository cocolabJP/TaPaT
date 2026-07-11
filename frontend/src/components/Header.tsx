import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { t } from '../i18n'

export type BreadcrumbItem = {
  label: string
  to?: string
}

type Props = {
  breadcrumbs: BreadcrumbItem[]
  rightAction?: ReactNode
}

export function Header({ breadcrumbs, rightAction }: Props) {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-900">
      <Link to="/" className="shrink-0 text-lg font-semibold">
        TaPaT
      </Link>

      <nav
        aria-label={t.header.breadcrumbsAriaLabel}
        className="ml-4 min-w-0 flex-1 truncate text-sm text-gray-500 dark:text-gray-400"
      >
        {breadcrumbs.map((item, index) => (
          <span key={index}>
            {index > 0 && <span className="mx-1.5">/</span>}
            {item.to ? (
              <Link to={item.to} className="hover:text-blue-600" title={item.label}>
                {item.label}
              </Link>
            ) : (
              <span title={item.label} className="text-gray-700 dark:text-gray-200">
                {item.label}
              </span>
            )}
          </span>
        ))}
      </nav>

      <div className="flex shrink-0 items-center">{rightAction}</div>
    </header>
  )
}
