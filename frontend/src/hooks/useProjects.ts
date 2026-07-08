import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addStoragePath,
  applyRescan,
  autoAnnotateImages,
  autoAnnotateStoragePath,
  bulkDeleteImages,
  createProject,
  deleteProject,
  deleteStoragePath,
  exportImages,
  fetchAnnotationJob,
  fetchProject,
  fetchProjects,
  importLabels,
  previewRescan,
  updateProject,
} from '../api/projects'
import type { AnnotationJobKind, AnnotationJobStatus, LabelKind } from '../types/project'

const PROJECTS_QUERY_KEY = ['projects']

export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: fetchProjects,
  })
}

export function useProject(id: number) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, id],
    queryFn: () => fetchProject(id),
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    },
  })
}

export function useUpdateProject(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { name?: string; description?: string }) => updateProject(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    },
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteProject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
    },
  })
}

export function useAddStoragePath(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (path: string) => addStoragePath(projectId, path),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, projectId] })
    },
  })
}

export function usePreviewRescan(projectId: number) {
  return useMutation({
    mutationFn: (storagePathId: number) => previewRescan(projectId, storagePathId),
  })
}

export function useApplyRescan(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (storagePathId: number) => applyRescan(projectId, storagePathId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, projectId] })
    },
  })
}

export function useImportLabels(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ storagePathId, labelKind }: { storagePathId: number; labelKind: LabelKind }) =>
      importLabels(projectId, storagePathId, labelKind),
    onSuccess: () => {
      // 取り込みで画像ステータス（unannotated -> in_progress）とBBoxが変わる。
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: ['boxes'] })
    },
  })
}

export function useAutoAnnotateStoragePath(projectId: number) {
  return useMutation({
    mutationFn: ({ storagePathId, kind }: { storagePathId: number; kind: AnnotationJobKind }) =>
      autoAnnotateStoragePath(projectId, storagePathId, kind),
  })
}

export function useAutoAnnotateImages(projectId: number) {
  return useMutation({
    mutationFn: ({ imageIds, kind }: { imageIds: number[]; kind: AnnotationJobKind }) =>
      autoAnnotateImages(projectId, imageIds, kind),
  })
}

const RUNNING_JOB_STATUSES: AnnotationJobStatus[] = ['pending', 'running']

// ジョブが完了/失敗するまで1秒間隔でポーリングする。完了後の画像・BBoxの
// 反映（['projects']・['boxes']の無効化）は呼び出し側でstatusの変化を見て行う。
export function useAnnotationJob(projectId: number, jobId: number | null) {
  return useQuery({
    queryKey: ['annotation-jobs', projectId, jobId],
    queryFn: () => fetchAnnotationJob(projectId, jobId as number),
    enabled: jobId !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status && !RUNNING_JOB_STATUSES.includes(status) ? false : 1000
    },
  })
}

export function useDeleteStoragePath(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (storagePathId: number) => deleteStoragePath(projectId, storagePathId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, projectId] })
    },
  })
}

export function useExportImages(projectId: number) {
  return useMutation({
    mutationFn: (imageIds: number[]) => exportImages(projectId, imageIds),
  })
}

export function useBulkDeleteImages(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (imageIds: number[]) => bulkDeleteImages(projectId, imageIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, projectId] })
    },
  })
}
