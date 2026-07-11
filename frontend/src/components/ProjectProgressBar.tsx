import { t } from '../i18n'
import type { ImageItem } from '../types/project'

type Props = {
  images: ImageItem[]
}

export function ProjectProgressBar({ images }: Props) {
  const total = images.length
  const done = images.filter((image) => image.status === 'done').length
  const percentage = total === 0 ? 0 : Math.round((done / total) * 100)

  return (
    <div>
      <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className="h-2 rounded-full bg-green-600"
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {t.projectProgress.doneOfTotal(done, total)}
      </p>
    </div>
  )
}
