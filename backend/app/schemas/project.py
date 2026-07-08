from typing import Literal

from pydantic import BaseModel


class StoragePathCreate(BaseModel):
    path: str


class StoragePathRead(BaseModel):
    id: int
    path: str
    created_at: str
    updated_at: str


class RescanPreview(BaseModel):
    added: list[str]
    removed: list[str]


class ProjectCreate(BaseModel):
    name: str
    description: str | None = None
    folder_paths: list[str] = []


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class ProjectRead(BaseModel):
    id: int
    name: str
    description: str | None
    image_count: int
    done_count: int
    unannotated_count: int
    in_progress_count: int
    created_at: str
    updated_at: str


class ImageRead(BaseModel):
    id: int
    storage_path_id: int
    filename: str
    relative_path: str
    width: int | None
    height: int | None
    status: str
    created_at: str
    updated_at: str


class ImageStatusUpdate(BaseModel):
    status: Literal["unannotated", "in_progress", "done"]


class LabelImportRequest(BaseModel):
    label_kind: Literal["block_type", "deterioration"]


class LabelImportResult(BaseModel):
    imported_images: int
    created_boxes: int
    skipped_existing: int
    missing_labels: int
    invalid_lines: int


class BulkDeleteImages(BaseModel):
    image_ids: list[int]


class ExportImagesRequest(BaseModel):
    image_ids: list[int]


class AutoAnnotateStoragePathRequest(BaseModel):
    kind: Literal["detect", "classify"] = "detect"


class AutoAnnotateImagesRequest(BaseModel):
    image_ids: list[int]
    kind: Literal["detect", "classify"] = "detect"


class AnnotationJobRead(BaseModel):
    id: int
    project_id: int
    kind: Literal["detect", "classify"]
    status: Literal["pending", "running", "done", "failed"]
    total_images: int
    processed_images: int
    created_boxes: int
    skipped_existing: int
    error_message: str | None
    created_at: str
    updated_at: str


class BoxStats(BaseModel):
    total: int
    by_block_type: dict[str, int]
    by_deterioration: dict[str, int]


class ProjectDetail(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: str
    updated_at: str
    storage_paths: list[StoragePathRead]
    images: list[ImageRead]
    box_stats: BoxStats
