import { ScanSearch, Tags } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { t } from '../i18n'
import { useAutoAnnotateImages, useAutoAnnotateStoragePath, useAnnotationJob } from '../hooks/useProjects'
import type { AnnotationJobKind, AnnotationJobStatus } from '../types/project'

type Target = { type: 'storage-path'; storagePathId: number } | { type: 'images'; imageIds: number[] }

type Props = {
  projectId: number
  target: Target
  onClose: () => void
}

const DONE_STATUSES: AnnotationJobStatus[] = ['done', 'failed']

const KIND_OPTIONS: { kind: AnnotationJobKind; icon: typeof ScanSearch; title: string; description: string }[] = [
  {
    kind: 'detect',
    icon: ScanSearch,
    title: t.autoAnnotationDialog.detectTitle,
    description: t.autoAnnotationDialog.detectDescription,
  },
  {
    kind: 'classify',
    icon: Tags,
    title: t.autoAnnotationDialog.classifyTitle,
    description: t.autoAnnotationDialog.classifyDescription,
  },
]

const RESULT_LABELS: Record<AnnotationJobKind, { count: string; skipped: string }> = {
  detect: { count: t.autoAnnotationDialog.detectResultCount, skipped: t.autoAnnotationDialog.detectResultSkipped },
  classify: {
    count: t.autoAnnotationDialog.classifyResultCount,
    skipped: t.autoAnnotationDialog.classifyResultSkipped,
  },
}

export function AutoAnnotationDialog({ projectId, target, onClose }: Props) {
  const [kind, setKind] = useState<AnnotationJobKind>('detect')
  const [jobId, setJobId] = useState<number | null>(null)
  const queryClient = useQueryClient()

  const startStoragePath = useAutoAnnotateStoragePath(projectId)
  const startImages = useAutoAnnotateImages(projectId)
  const { data: job, isError: isJobError, error: jobError } = useAnnotationJob(projectId, jobId)

  const isStarting = startStoragePath.isPending || startImages.isPending
  const startErrorMessage = startStoragePath.isError
    ? startStoragePath.error.message
    : startImages.isError
      ? startImages.error.message
      : null

  const status = job?.status
  useEffect(() => {
    if (status && DONE_STATUSES.includes(status)) {
      // 画像ステータス・BBoxが変わっているため最新化する。
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['boxes'] })
    }
  }, [status, queryClient])

  function handleStart() {
    const onSuccess = (created: { id: number }) => setJobId(created.id)
    if (target.type === 'storage-path') {
      startStoragePath.mutate({ storagePathId: target.storagePathId, kind }, { onSuccess })
    } else {
      startImages.mutate({ imageIds: target.imageIds, kind }, { onSuccess })
    }
  }

  const isFinished = status !== undefined && DONE_STATUSES.includes(status)
  const percentage = job && job.total_images > 0 ? Math.round((job.processed_images / job.total_images) * 100) : 0
  const resultLabels = RESULT_LABELS[job?.kind ?? kind]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg dark:bg-gray-800">
        <h2 className="text-lg font-medium">{t.autoAnnotationDialog.title}</h2>

        {jobId === null ? (
          <>
            <div className="mt-4 flex flex-col gap-2">
              {KIND_OPTIONS.map((option) => {
                const selected = kind === option.kind
                const Icon = option.icon
                return (
                  <button
                    key={option.kind}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setKind(option.kind)}
                    className={`flex items-start gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm transition ${
                      selected
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                        : 'border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600'
                    }`}
                  >
                    <Icon size={16} className="mt-0.5 shrink-0" />
                    <span>
                      <span className="block font-medium">{option.title}</span>
                      <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                        {option.description}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {startErrorMessage && <p className="mt-3 text-sm text-red-600">{startErrorMessage}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-gray-300 px-4 py-2 text-sm dark:border-gray-600"
              >
                {t.autoAnnotationDialog.cancel}
              </button>
              <button
                type="button"
                onClick={handleStart}
                disabled={isStarting}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {isStarting ? t.autoAnnotationDialog.starting : t.autoAnnotationDialog.run}
              </button>
            </div>
          </>
        ) : (
          <>
            {isJobError && <p className="mt-3 text-sm text-red-600">{jobError.message}</p>}

            {job && (
              <>
                <div className="mt-4">
                  <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        job.status === 'failed' ? 'bg-red-600' : 'bg-blue-600'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {t.autoAnnotationDialog.imagesProcessed(job.processed_images, job.total_images)}
                  </p>
                </div>

                <dl className="mt-4 space-y-1.5 text-sm">
                  {[
                    [resultLabels.count, job.created_boxes],
                    [resultLabels.skipped, job.skipped_existing],
                  ].map(([label, count]) => (
                    <div key={label} className="flex justify-between">
                      <dt className="text-gray-600 dark:text-gray-300">{label}</dt>
                      <dd className="tabular-nums font-medium">{t.common.countUnit(count as number)}</dd>
                    </div>
                  ))}
                </dl>

                {job.status === 'failed' && (
                  <p className="mt-3 text-sm text-red-600">
                    {job.error_message ?? t.autoAnnotationDialog.processingFailed}
                  </p>
                )}
              </>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={!isFinished}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {isFinished ? t.autoAnnotationDialog.close : t.autoAnnotationDialog.running}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
