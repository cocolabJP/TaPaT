import { t } from '../i18n'
import { DETERIORATION_META, DETERIORATION_ORDER, TYPE_META } from '../lib/labels'
import type { BoxStats } from '../types/project'

type Props = {
  stats: BoxStats
}

export function ProjectBoxStats({ stats }: Props) {
  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-2 rounded border border-gray-200 px-4 py-3 text-sm dark:border-gray-700">
      <div>
        <p className="text-xs text-gray-500 dark:text-gray-400">{t.projectBoxStats.totalInstances}</p>
        <p className="text-lg font-medium">{stats.total}</p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {(Object.keys(TYPE_META) as (keyof typeof TYPE_META)[]).map((type) => (
          <div key={type} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: TYPE_META[type].color }}
            />
            <span className="text-gray-600 dark:text-gray-300">{TYPE_META[type].text}</span>
            <span className="font-medium">{stats.by_block_type[type] ?? 0}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {DETERIORATION_ORDER.map((deterioration) => (
          <div key={deterioration} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: DETERIORATION_META[deterioration].color }}
            />
            <span className="text-gray-600 dark:text-gray-300">{DETERIORATION_META[deterioration].text}</span>
            <span className="font-medium">{stats.by_deterioration[deterioration] ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
