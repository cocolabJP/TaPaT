import { Settings } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { t } from '../i18n'
import type { Project } from '../types/project'

type Props = {
  project: Project
}

const STATUS_BADGES: { key: keyof Project; className: string }[] = [
  {
    key: 'done_count',
    className: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
  {
    key: 'unannotated_count',
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  },
  {
    key: 'in_progress_count',
    className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  },
]

function formatDate(isoString: string): string {
  return isoString.slice(0, 10)
}

export function ProjectCard({ project }: Props) {
  const navigate = useNavigate()

  return (
    <Link
      to={`/projects/${project.id}`}
      className="relative block rounded-lg border border-gray-200 p-4 shadow-sm transition hover:shadow-md dark:border-gray-700"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 truncate text-lg font-medium">{project.name}</h2>
        <button
          type="button"
          aria-label={t.projectCard.settingsAriaLabel}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            navigate(`/projects/${project.id}/settings`)
          }}
          className="shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700"
        >
          <Settings size={16} />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-sm text-gray-600 dark:text-gray-300">{project.image_count}</span>
        <div className="flex shrink-0 gap-1.5">
          {STATUS_BADGES.map(({ key, className }) => (
            <span key={key} className={`rounded px-2 py-0.5 text-xs font-medium ${className}`}>
              {project[key]}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-2 line-clamp-3 min-h-15 text-sm text-gray-500 dark:text-gray-400">
        {project.description}
      </p>

      <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">{formatDate(project.created_at)}</p>
    </Link>
  )
}
