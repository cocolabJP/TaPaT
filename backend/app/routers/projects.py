import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response

from app.core.errors import (
    AnnotationJobNotFoundError,
    LabelsDirectoryNotFoundError,
    ProjectImagesDirectoryNotFoundError,
    ProjectNotFoundError,
    StoragePathNotFoundError,
)
from app.db import get_connection
from app.schemas.project import (
    AnnotationJobRead,
    AutoAnnotateImagesRequest,
    AutoAnnotateStoragePathRequest,
    BulkDeleteImages,
    ExportImagesRequest,
    LabelImportRequest,
    LabelImportResult,
    ProjectCreate,
    ProjectDetail,
    ProjectRead,
    ProjectUpdate,
    RescanPreview,
    StoragePathCreate,
    StoragePathRead,
)
from app.services import auto_annotation_service, export_service, label_import_service, project_service

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", response_model=ProjectRead)
def create_project(payload: ProjectCreate, conn: sqlite3.Connection = Depends(get_connection)) -> dict:
    try:
        return project_service.create_project(conn, payload.name, payload.description, payload.folder_paths)
    except ProjectImagesDirectoryNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


@router.get("", response_model=list[ProjectRead])
def list_projects(conn: sqlite3.Connection = Depends(get_connection)) -> list[dict]:
    try:
        return project_service.list_projects(conn)
    finally:
        conn.close()


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(project_id: int, conn: sqlite3.Connection = Depends(get_connection)) -> dict:
    try:
        return project_service.get_project_detail(conn, project_id)
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.patch("/{project_id}", response_model=ProjectRead)
def update_project(
    project_id: int, payload: ProjectUpdate, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return project_service.update_project(conn, project_id, payload)
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, conn: sqlite3.Connection = Depends(get_connection)) -> Response:
    try:
        project_service.delete_project(conn, project_id)
        return Response(status_code=204)
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/images/bulk-delete", status_code=204)
def bulk_delete_images(
    project_id: int, payload: BulkDeleteImages, conn: sqlite3.Connection = Depends(get_connection)
) -> Response:
    try:
        project_service.bulk_delete_images(conn, project_id, payload.image_ids)
        return Response(status_code=204)
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/export")
def export_images(
    project_id: int, payload: ExportImagesRequest, conn: sqlite3.Connection = Depends(get_connection)
) -> Response:
    try:
        zip_bytes = export_service.export_images_zip(conn, project_id, payload.image_ids)
        return Response(
            content=zip_bytes,
            media_type="application/zip",
            headers={"Content-Disposition": 'attachment; filename="export.zip"'},
        )
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/storage-paths", response_model=StoragePathRead)
def add_storage_path(
    project_id: int, payload: StoragePathCreate, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return project_service.add_storage_path(conn, project_id, payload.path)
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ProjectImagesDirectoryNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


@router.get("/{project_id}/storage-paths/{storage_path_id}/rescan/preview", response_model=RescanPreview)
def preview_rescan(
    project_id: int, storage_path_id: int, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return project_service.preview_rescan(conn, storage_path_id)
    except StoragePathNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ProjectImagesDirectoryNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/storage-paths/{storage_path_id}/rescan", response_model=RescanPreview)
def apply_rescan(
    project_id: int, storage_path_id: int, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return project_service.apply_rescan(conn, storage_path_id)
    except StoragePathNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ProjectImagesDirectoryNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/storage-paths/{storage_path_id}/import-labels", response_model=LabelImportResult)
def import_labels(
    project_id: int,
    storage_path_id: int,
    payload: LabelImportRequest,
    conn: sqlite3.Connection = Depends(get_connection),
) -> dict:
    try:
        return label_import_service.import_labels(conn, storage_path_id, payload.label_kind)
    except StoragePathNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except LabelsDirectoryNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/storage-paths/{storage_path_id}/auto-annotate", response_model=AnnotationJobRead)
def auto_annotate_storage_path(
    project_id: int,
    storage_path_id: int,
    payload: AutoAnnotateStoragePathRequest = AutoAnnotateStoragePathRequest(),
    conn: sqlite3.Connection = Depends(get_connection),
) -> dict:
    try:
        return auto_annotation_service.start_job(
            conn, project_id, kind=payload.kind, storage_path_id=storage_path_id
        )
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except StoragePathNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.post("/{project_id}/auto-annotate", response_model=AnnotationJobRead)
def auto_annotate_images(
    project_id: int, payload: AutoAnnotateImagesRequest, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return auto_annotation_service.start_job(
            conn, project_id, kind=payload.kind, image_ids=payload.image_ids
        )
    except ProjectNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.get("/{project_id}/annotation-jobs/{job_id}", response_model=AnnotationJobRead)
def get_annotation_job(
    project_id: int, job_id: int, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return auto_annotation_service.get_job(conn, job_id)
    except AnnotationJobNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.delete("/{project_id}/storage-paths/{storage_path_id}", status_code=204)
def delete_storage_path(
    project_id: int, storage_path_id: int, conn: sqlite3.Connection = Depends(get_connection)
) -> Response:
    try:
        project_service.delete_storage_path(conn, storage_path_id)
        return Response(status_code=204)
    except StoragePathNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()
