import { t } from '../i18n'
import type { ImageStatus } from '../types/project'

export const STATUS_LABEL: Record<ImageStatus, string> = {
  unannotated: t.status.unannotated,
  in_progress: t.status.inProgress,
  done: t.status.done,
}

const STATUS_CLASS: Record<ImageStatus, string> = {
  unannotated: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  in_progress: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  done: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
}

type Props = {
  status: ImageStatus
}

export function ImageStatusBadge({ status }: Props) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}
