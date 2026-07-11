import { useState, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'

import { t } from '../i18n'
import { useCreateProject } from '../hooks/useProjects'

type Props = {
  onClose: () => void
}

export function CreateProjectDialog({ onClose }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [folderPaths, setFolderPaths] = useState<string[]>([''])
  const createProject = useCreateProject()

  function updateFolderPath(index: number, value: string) {
    setFolderPaths((paths) => paths.map((path, i) => (i === index ? value : path)))
  }

  function addFolderPathRow() {
    setFolderPaths((paths) => [...paths, ''])
  }

  function removeFolderPathRow(index: number) {
    setFolderPaths((paths) => paths.filter((_, i) => i !== index))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    createProject.mutate(
      {
        name,
        description: description || undefined,
        folder_paths: folderPaths.map((path) => path.trim()).filter((path) => path !== ''),
      },
      { onSuccess: onClose },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg dark:bg-gray-800">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t.createProjectDialog.title}</h2>
          <button type="button" onClick={onClose} aria-label={t.createProjectDialog.closeAriaLabel}>
            <X size={20} />
          </button>
        </div>

        <form className="mt-4 flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1 text-sm">
            {t.createProjectDialog.projectName}
            <input
              className="rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            {t.createProjectDialog.descriptionOptional}
            <textarea
              className="rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </label>

          <div className="flex flex-col gap-2 text-sm">
            <span>{t.createProjectDialog.folderPathsLabel}</span>
            {folderPaths.map((path, index) => (
              <div key={index} className="flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-900"
                  value={path}
                  onChange={(e) => updateFolderPath(index, e.target.value)}
                  placeholder="/path/to/project"
                />
                {folderPaths.length > 1 && (
                  <button
                    type="button"
                    aria-label={t.createProjectDialog.removePathAriaLabel}
                    onClick={() => removeFolderPathRow(index)}
                    className="rounded p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addFolderPathRow}
              className="flex items-center gap-1 self-start text-sm text-blue-600"
            >
              <Plus size={14} />
              {t.createProjectDialog.addDirectory}
            </button>
          </div>

          {createProject.isError && (
            <p className="text-sm text-red-600">{createProject.error.message}</p>
          )}

          <button
            type="submit"
            disabled={createProject.isPending}
            className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {createProject.isPending ? t.createProjectDialog.creating : t.createProjectDialog.create}
          </button>
        </form>
      </div>
    </div>
  )
}
