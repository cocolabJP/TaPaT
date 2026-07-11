import { Download, Settings, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { imageFileUrl } from '../api/images'
import { AutoAnnotationDialog } from '../components/AutoAnnotationDialog'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Header } from '../components/Header'
import { ImageStatusBadge, STATUS_LABEL } from '../components/ImageStatusBadge'
import { ProjectBoxStats } from '../components/ProjectBoxStats'
import { ProjectProgressBar } from '../components/ProjectProgressBar'
import { t } from '../i18n'
import { useBulkDeleteImages, useExportImages, useProject } from '../hooks/useProjects'
import { groupByDirectory, sortImages, type ImageSortKey } from '../lib/imageTable'
import type { ImageItem, ImageStatus } from '../types/project'

type StatusFilter = 'all' | ImageStatus

const STATUS_FILTERS: StatusFilter[] = ['all', 'unannotated', 'in_progress', 'done']

const SORT_OPTIONS: { key: ImageSortKey; label: string }[] = [
  { key: 'directory', label: t.projectPage.sortByDirectory },
  { key: 'filename', label: t.projectPage.sortByFilename },
]

export function ProjectPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const navigate = useNavigate()
  const { data: project, isLoading, isError, error } = useProject(projectId)
  const bulkDeleteImages = useBulkDeleteImages(projectId)
  const exportImages = useExportImages(projectId)

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isConfirmingDelete, setConfirmingDelete] = useState(false)
  const [isAutoAnnotating, setIsAutoAnnotating] = useState(false)
  const [directoryFilter, setDirectoryFilter] = useState<'all' | number>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<ImageSortKey>('directory')

  const storagePathsById = useMemo(
    () => new Map(project?.storage_paths.map((sp) => [sp.id, sp]) ?? []),
    [project],
  )

  const visibleImages = useMemo(() => {
    const pathById = new Map(project?.storage_paths.map((sp) => [sp.id, sp.path]) ?? [])
    const filtered = (project?.images ?? []).filter(
      (image) =>
        (directoryFilter === 'all' || image.storage_path_id === directoryFilter) &&
        (statusFilter === 'all' || image.status === statusFilter),
    )
    return sortImages(filtered, pathById, sortKey)
  }, [project, directoryFilter, statusFilter, sortKey])

  const directoryGroups = useMemo(
    () => (sortKey === 'directory' ? groupByDirectory(visibleImages) : null),
    [visibleImages, sortKey],
  )

  function statusCount(target: StatusFilter): number {
    const base = (project?.images ?? []).filter(
      (image) => directoryFilter === 'all' || image.storage_path_id === directoryFilter,
    )
    return target === 'all' ? base.length : base.filter((image) => image.status === target).length
  }

  function setSelected(imageIds: number[], checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of imageIds) {
        if (checked) {
          next.add(id)
        } else {
          next.delete(id)
        }
      }
      return next
    })
  }

  function handleBulkDelete() {
    bulkDeleteImages.mutate(Array.from(selectedIds), {
      onSuccess: () => {
        setSelectedIds(new Set())
        setConfirmingDelete(false)
      },
    })
  }

  function handleExport() {
    exportImages.mutate(Array.from(selectedIds), {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'export.zip'
        link.click()
        URL.revokeObjectURL(url)
      },
    })
  }

  const allSelected = visibleImages.length > 0 && visibleImages.every((image) => selectedIds.has(image.id))

  function renderRow(image: ImageItem) {
    return (
      <tr
        key={image.id}
        onClick={() => navigate(`/projects/${projectId}/images/${image.id}`)}
        className="cursor-pointer border-b border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800"
      >
        <td className="py-2 pr-2" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            aria-label={t.projectPage.selectImageAriaLabel(image.filename)}
            checked={selectedIds.has(image.id)}
            onChange={(e) => setSelected([image.id], e.target.checked)}
          />
        </td>
        <td className="py-2 pr-2">
          <img src={imageFileUrl(image.id)} alt="" className="h-16 w-16 rounded object-cover" />
        </td>
        <td className="max-w-0 py-2 pr-2 text-gray-500 dark:text-gray-400">
          <div className="overflow-x-auto whitespace-nowrap">
            {storagePathsById.get(image.storage_path_id)?.path}
          </div>
        </td>
        <td className="max-w-0 truncate py-2 pr-2">
          <span title={image.filename}>{image.filename}</span>
        </td>
        <td className="py-2">
          <ImageStatusBadge status={image.status} />
        </td>
      </tr>
    )
  }

  return (
    <div className="flex h-screen flex-col">
      {project && (
        <Header
          breadcrumbs={[{ label: 'Projects', to: '/' }, { label: project.name }]}
          rightAction={
            <Link
              to={`/projects/${project.id}/settings`}
              className="flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-600"
            >
              <Settings size={14} />
              <span className="hidden sm:inline">{t.projectPage.settings}</span>
            </Link>
          }
        />
      )}

      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col p-6">
        {isLoading && <p className="text-gray-500">{t.common.loading}</p>}
        {isError && <p className="text-red-600">{error.message}</p>}

        {project && (
          <>
            <div>
              <h1 className="text-2xl font-medium">{project.name}</h1>
              {project.description && (
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{project.description}</p>
              )}
            </div>

            <div className="mt-4">
              <ProjectProgressBar images={project.images} />
            </div>

            <div className="mt-4">
              <ProjectBoxStats stats={project.box_stats} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <select
                aria-label={t.projectPage.filterByDirectoryAriaLabel}
                value={directoryFilter === 'all' ? 'all' : String(directoryFilter)}
                onChange={(e) =>
                  setDirectoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="max-w-60 rounded border border-gray-300 px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900"
              >
                <option value="all">{t.projectPage.allDirectories}</option>
                {project.storage_paths.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.path}
                  </option>
                ))}
              </select>

              <div className="flex gap-1">
                {STATUS_FILTERS.map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => setStatusFilter(target)}
                    className={`rounded px-2 py-1 text-xs ${
                      statusFilter === target
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
                    }`}
                  >
                    {target === 'all' ? t.projectPage.allFilter : STATUS_LABEL[target]} {statusCount(target)}
                  </button>
                ))}
              </div>

              <div className="flex overflow-hidden rounded border border-gray-300 dark:border-gray-600">
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setSortKey(option.key)}
                    className={`px-2 py-1 text-xs ${
                      sortKey === option.key
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-600 hover:bg-gray-100 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex h-8 items-center">
                {selectedIds.size > 0 && (
                  <>
                    <span className="mr-3 text-gray-600 dark:text-gray-300">
                      {t.projectPage.selectedCount(selectedIds.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAutoAnnotating(true)}
                      className="mr-2 flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 dark:border-gray-600"
                    >
                      <Sparkles size={14} />
                      {t.projectPage.autoAnnotation}
                    </button>
                    <button
                      type="button"
                      onClick={handleExport}
                      disabled={exportImages.isPending}
                      className="mr-2 flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 dark:border-gray-600"
                    >
                      <Download size={14} />
                      {exportImages.isPending ? t.projectPage.exporting : t.projectPage.export}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="flex items-center gap-1 rounded border border-red-600 px-3 py-1.5 text-red-600"
                    >
                      <Trash2 size={14} />
                      {t.projectPage.delete}
                    </button>
                  </>
                )}
              </div>
            </div>

            {visibleImages.length === 0 ? (
              <p className="mt-4 text-gray-500">
                {project.images.length === 0 ? t.projectPage.noImages : t.projectPage.noMatchingImages}
              </p>
            ) : (
              <div className="mt-2 min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-160 border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-gray-900">
                    <tr className="border-b border-gray-200 text-left text-gray-500 dark:border-gray-700 dark:text-gray-400">
                      <th className="w-10 py-2 pr-2">
                        <input
                          type="checkbox"
                          aria-label={t.projectPage.selectAllAriaLabel}
                          checked={allSelected}
                          onChange={(e) =>
                            setSelected(
                              visibleImages.map((image) => image.id),
                              e.target.checked,
                            )
                          }
                        />
                      </th>
                      <th className="w-20 py-2 pr-2 font-medium">{t.projectPage.thumbnail}</th>
                      <th className="py-2 pr-2 font-medium">{t.projectPage.directory}</th>
                      <th className="py-2 pr-2 font-medium">{t.projectPage.filename}</th>
                      <th className="w-24 py-2 font-medium">{t.projectPage.statusColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {directoryGroups
                      ? directoryGroups.map((group) => {
                          const groupIds = group.images.map((image) => image.id)
                          const selectedCount = groupIds.filter((id) => selectedIds.has(id)).length
                          return [
                            <tr
                              key={`group-${group.storagePathId}`}
                              className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/60"
                            >
                              <td className="py-1.5 pr-2">
                                <input
                                  type="checkbox"
                                  aria-label={t.projectPage.selectAllInDirectoryAriaLabel}
                                  checked={selectedCount === groupIds.length}
                                  ref={(el) => {
                                    if (el) el.indeterminate = selectedCount > 0 && selectedCount < groupIds.length
                                  }}
                                  onChange={(e) => setSelected(groupIds, e.target.checked)}
                                />
                              </td>
                              <td colSpan={4} className="max-w-0 py-1.5 pr-2">
                                <div className="flex items-center gap-2">
                                  <div className="overflow-x-auto whitespace-nowrap text-xs font-medium text-gray-600 dark:text-gray-300">
                                    {storagePathsById.get(group.storagePathId)?.path}
                                  </div>
                                  <span className="shrink-0 text-xs text-gray-400">
                                    {t.projectPage.groupImageCount(groupIds.length)}
                                  </span>
                                </div>
                              </td>
                            </tr>,
                            ...group.images.map(renderRow),
                          ]
                        })
                      : visibleImages.map(renderRow)}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {exportImages.isError && (
          <p className="mt-2 text-sm text-red-600">{exportImages.error.message}</p>
        )}

        {isConfirmingDelete && (
          <ConfirmDialog
            title={t.projectPage.confirmDeleteTitle}
            message={t.projectPage.confirmDeleteMessage(selectedIds.size)}
            isConfirming={bulkDeleteImages.isPending}
            onConfirm={handleBulkDelete}
            onCancel={() => setConfirmingDelete(false)}
          />
        )}

        {isAutoAnnotating && (
          <AutoAnnotationDialog
            projectId={projectId}
            target={{ type: 'images', imageIds: Array.from(selectedIds) }}
            onClose={() => setIsAutoAnnotating(false)}
          />
        )}
      </div>
    </div>
  )
}
