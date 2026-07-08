import type {
  AnnotationJob,
  AnnotationJobKind,
  LabelImportResult,
  LabelKind,
  Project,
  ProjectDetail,
  RescanPreview,
  StoragePath,
} from '../types/project'

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    return body.detail ?? response.statusText
  } catch {
    return response.statusText
  }
}

export async function fetchProjects(): Promise<Project[]> {
  const response = await fetch('/api/projects')
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function fetchProject(id: number): Promise<ProjectDetail> {
  const response = await fetch(`/api/projects/${id}`)
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function createProject(input: {
  name: string
  description?: string
  folder_paths: string[]
}): Promise<Project> {
  const response = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function updateProject(
  id: number,
  input: { name?: string; description?: string },
): Promise<Project> {
  const response = await fetch(`/api/projects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function deleteProject(id: number): Promise<void> {
  const response = await fetch(`/api/projects/${id}`, { method: 'DELETE' })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
}

export async function addStoragePath(projectId: number, path: string): Promise<StoragePath> {
  const response = await fetch(`/api/projects/${projectId}/storage-paths`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function previewRescan(projectId: number, storagePathId: number): Promise<RescanPreview> {
  const response = await fetch(
    `/api/projects/${projectId}/storage-paths/${storagePathId}/rescan/preview`,
  )
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function applyRescan(projectId: number, storagePathId: number): Promise<RescanPreview> {
  const response = await fetch(`/api/projects/${projectId}/storage-paths/${storagePathId}/rescan`, {
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function importLabels(
  projectId: number,
  storagePathId: number,
  labelKind: LabelKind,
): Promise<LabelImportResult> {
  const response = await fetch(
    `/api/projects/${projectId}/storage-paths/${storagePathId}/import-labels`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label_kind: labelKind }),
    },
  )
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function autoAnnotateStoragePath(
  projectId: number,
  storagePathId: number,
  kind: AnnotationJobKind,
): Promise<AnnotationJob> {
  const response = await fetch(
    `/api/projects/${projectId}/storage-paths/${storagePathId}/auto-annotate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    },
  )
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function autoAnnotateImages(
  projectId: number,
  imageIds: number[],
  kind: AnnotationJobKind,
): Promise<AnnotationJob> {
  const response = await fetch(`/api/projects/${projectId}/auto-annotate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_ids: imageIds, kind }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function fetchAnnotationJob(projectId: number, jobId: number): Promise<AnnotationJob> {
  const response = await fetch(`/api/projects/${projectId}/annotation-jobs/${jobId}`)
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.json()
}

export async function deleteStoragePath(projectId: number, storagePathId: number): Promise<void> {
  const response = await fetch(`/api/projects/${projectId}/storage-paths/${storagePathId}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
}

export async function exportImages(projectId: number, imageIds: number[]): Promise<Blob> {
  const response = await fetch(`/api/projects/${projectId}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_ids: imageIds }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
  return response.blob()
}

export async function bulkDeleteImages(projectId: number, imageIds: number[]): Promise<void> {
  const response = await fetch(`/api/projects/${projectId}/images/bulk-delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_ids: imageIds }),
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }
}
