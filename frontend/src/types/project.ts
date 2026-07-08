export type StoragePath = {
  id: number
  path: string
  created_at: string
  updated_at: string
}

export type Project = {
  id: number
  name: string
  description: string | null
  image_count: number
  done_count: number
  unannotated_count: number
  in_progress_count: number
  created_at: string
  updated_at: string
}

export type ImageStatus = 'unannotated' | 'in_progress' | 'done'

export type ImageItem = {
  id: number
  storage_path_id: number
  filename: string
  relative_path: string
  width: number | null
  height: number | null
  status: ImageStatus
  created_at: string
  updated_at: string
}

export type BoxStats = {
  total: number
  by_block_type: Record<string, number>
  by_deterioration: Record<string, number>
}

export type ProjectDetail = {
  id: number
  name: string
  description: string | null
  created_at: string
  updated_at: string
  storage_paths: StoragePath[]
  images: ImageItem[]
  box_stats: BoxStats
}

export type RescanPreview = {
  added: string[]
  removed: string[]
}

export type LabelKind = 'block_type' | 'deterioration'

export type LabelImportResult = {
  imported_images: number
  created_boxes: number
  skipped_existing: number
  missing_labels: number
  invalid_lines: number
}

export type AnnotationJobStatus = 'pending' | 'running' | 'done' | 'failed'

export type AnnotationJobKind = 'detect' | 'classify'

export type AnnotationJob = {
  id: number
  project_id: number
  kind: AnnotationJobKind
  status: AnnotationJobStatus
  total_images: number
  processed_images: number
  created_boxes: number
  skipped_existing: number
  error_message: string | null
  created_at: string
  updated_at: string
}
