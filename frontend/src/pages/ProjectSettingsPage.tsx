import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FileInput, RefreshCw, Sparkles, Trash2 } from 'lucide-react'

import { AutoAnnotationDialog } from '../components/AutoAnnotationDialog'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Header } from '../components/Header'
import { ImportLabelsDialog } from '../components/ImportLabelsDialog'
import {
  useAddStoragePath,
  useApplyRescan,
  useDeleteProject,
  useDeleteStoragePath,
  useImportLabels,
  usePreviewRescan,
  useProject,
  useUpdateProject,
} from '../hooks/useProjects'
import type { LabelImportResult, LabelKind, RescanPreview } from '../types/project'

export function ProjectSettingsPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const navigate = useNavigate()

  const { data: project, isLoading, isError, error } = useProject(projectId)
  const updateProject = useUpdateProject(projectId)
  const deleteProject = useDeleteProject()
  const addStoragePath = useAddStoragePath(projectId)
  const previewRescan = usePreviewRescan(projectId)
  const applyRescan = useApplyRescan(projectId)
  const deleteStoragePath = useDeleteStoragePath(projectId)
  const importLabels = useImportLabels(projectId)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isConfirmingDelete, setConfirmingDelete] = useState(false)
  const [newPath, setNewPath] = useState('')
  const [rescanTarget, setRescanTarget] = useState<{
    storagePathId: number
    preview: RescanPreview
  } | null>(null)
  const [deleteStorageTarget, setDeleteStorageTarget] = useState<number | null>(null)
  const [importTarget, setImportTarget] = useState<number | null>(null)
  const [importResult, setImportResult] = useState<LabelImportResult | null>(null)
  const [autoAnnotateStoragePathId, setAutoAnnotateStoragePathId] = useState<number | null>(null)

  useEffect(() => {
    if (project) {
      setName(project.name)
      setDescription(project.description ?? '')
    }
  }, [project])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    updateProject.mutate({ name, description }, { onSuccess: () => navigate(`/projects/${projectId}`) })
  }

  function handleDelete() {
    deleteProject.mutate(projectId, { onSuccess: () => navigate('/') })
  }

  function handleAddStoragePath(e: FormEvent) {
    e.preventDefault()
    addStoragePath.mutate(newPath, { onSuccess: () => setNewPath('') })
  }

  function handleRescanClick(storagePathId: number) {
    previewRescan.mutate(storagePathId, {
      onSuccess: (preview) => setRescanTarget({ storagePathId, preview }),
    })
  }

  function handleRescanConfirm() {
    if (!rescanTarget) return
    applyRescan.mutate(rescanTarget.storagePathId, {
      onSuccess: () => setRescanTarget(null),
    })
  }

  function handleImportClick(storagePathId: number) {
    importLabels.reset()
    setImportResult(null)
    setImportTarget(storagePathId)
  }

  function handleImport(labelKind: LabelKind) {
    if (importTarget === null) return
    importLabels.mutate(
      { storagePathId: importTarget, labelKind },
      { onSuccess: (result) => setImportResult(result) },
    )
  }

  return (
    <>
      {project && (
        <Header
          breadcrumbs={[
            { label: 'Projects', to: '/' },
            { label: project.name, to: `/projects/${projectId}` },
            { label: '設定' },
          ]}
        />
      )}

      <div className="mx-auto max-w-lg p-6">
        {isLoading && <p className="text-gray-500">読み込み中...</p>}
        {isError && <p className="text-red-600">{error.message}</p>}

        {project && (
          <>
            <h1 className="text-2xl font-medium">プロジェクト設定</h1>

            <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
              <label className="flex flex-col gap-1 text-sm">
                プロジェクト名
                <input
                  className="rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                説明
                <textarea
                  className="rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                />
              </label>

              {updateProject.isError && <p className="text-sm text-red-600">{updateProject.error.message}</p>}

              <button
                type="submit"
                disabled={updateProject.isPending}
                className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
              >
                {updateProject.isPending ? '保存中...' : '保存'}
              </button>
            </form>

            <div className="mt-10 border-t border-gray-200 pt-6 dark:border-gray-700">
              <h2 className="text-sm font-medium">ストレージディレクトリ</h2>

              <ul className="mt-3 flex flex-col gap-2">
                {project.storage_paths.map((storagePath) => (
                  <li
                    key={storagePath.id}
                    className="flex items-center justify-between gap-2 rounded border border-gray-200 px-3 py-2 text-sm dark:border-gray-700"
                  >
                    <div className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{storagePath.path}</div>
                    <button
                      type="button"
                      onClick={() => handleRescanClick(storagePath.id)}
                      disabled={previewRescan.isPending}
                      aria-label="再スキャン"
                      className="flex items-center gap-1 rounded p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <RefreshCw size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleImportClick(storagePath.id)}
                      aria-label="ラベル読み込み"
                      className="flex items-center gap-1 rounded p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <FileInput size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoAnnotateStoragePathId(storagePath.id)}
                      aria-label="自動アノテーション"
                      className="flex items-center gap-1 rounded p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <Sparkles size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteStorageTarget(storagePath.id)}
                      aria-label="登録解除"
                      className="flex items-center gap-1 rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
                {project.storage_paths.length === 0 && (
                  <li className="text-sm text-gray-500">登録済みのディレクトリはありません。</li>
                )}
              </ul>

              <form className="mt-4 flex gap-2" onSubmit={handleAddStoragePath}>
                <input
                  className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900"
                  value={newPath}
                  onChange={(e) => setNewPath(e.target.value)}
                  placeholder="/path/to/project"
                  required
                />
                <button
                  type="submit"
                  disabled={addStoragePath.isPending}
                  className="rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-gray-600"
                >
                  {addStoragePath.isPending ? '追加中...' : '追加'}
                </button>
              </form>
              {addStoragePath.isError && (
                <p className="mt-1 text-sm text-red-600">{addStoragePath.error.message}</p>
              )}
            </div>

            <div className="mt-10 border-t border-gray-200 pt-6 dark:border-gray-700">
              <h2 className="text-sm font-medium text-red-600">危険な操作</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                プロジェクトを削除すると，登録済みの画像・BBox情報が全て削除されます（元の画像ファイルは削除されません）。
              </p>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="mt-3 rounded border border-red-600 px-4 py-2 text-sm text-red-600"
              >
                プロジェクトを削除
              </button>
            </div>

            {isConfirmingDelete && (
              <ConfirmDialog
                title="プロジェクトを削除しますか？"
                message={`「${project.name}」を削除します。この操作は取り消せません。`}
                isConfirming={deleteProject.isPending}
                onConfirm={handleDelete}
                onCancel={() => setConfirmingDelete(false)}
              />
            )}

            {rescanTarget && (
              <ConfirmDialog
                title="再スキャンを反映しますか？"
                message={`追加: ${rescanTarget.preview.added.length}件，削除: ${rescanTarget.preview.removed.length}件（削除される画像はBBox情報も含めて失われます）。`}
                confirmLabel="反映"
                isConfirming={applyRescan.isPending}
                onConfirm={handleRescanConfirm}
                onCancel={() => setRescanTarget(null)}
              />
            )}

            {importTarget !== null && (
              <ImportLabelsDialog
                isImporting={importLabels.isPending}
                result={importResult}
                errorMessage={importLabels.isError ? importLabels.error.message : null}
                onImport={handleImport}
                onClose={() => {
                  setImportTarget(null)
                  setImportResult(null)
                }}
              />
            )}

            {autoAnnotateStoragePathId !== null && (
              <AutoAnnotationDialog
                projectId={projectId}
                target={{ type: 'storage-path', storagePathId: autoAnnotateStoragePathId }}
                onClose={() => setAutoAnnotateStoragePathId(null)}
              />
            )}

            {deleteStorageTarget !== null && (
              <ConfirmDialog
                title="ディレクトリの登録を解除しますか？"
                message="このディレクトリの登録を解除します。紐づく画像・BBox情報も削除されます（元の画像ファイルは削除されません）。"
                isConfirming={deleteStoragePath.isPending}
                onConfirm={() =>
                  deleteStoragePath.mutate(deleteStorageTarget, {
                    onSuccess: () => setDeleteStorageTarget(null),
                  })
                }
                onCancel={() => setDeleteStorageTarget(null)}
              />
            )}
          </>
        )}
      </div>
    </>
  )
}
