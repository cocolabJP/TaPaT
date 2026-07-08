import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.core.errors import ImageNotFoundError
from app.db import get_connection
from app.schemas.box import BoxCreate, BoxRead
from app.schemas.project import ImageRead, ImageStatusUpdate
from app.services import box_service, image_service

router = APIRouter(prefix="/api/images", tags=["images"])


@router.get("/{image_id}/file")
def get_image_file(image_id: int, conn: sqlite3.Connection = Depends(get_connection)) -> FileResponse:
    try:
        file_path = image_service.get_image_file_path(conn, image_id)
        return FileResponse(file_path)
    except ImageNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.patch("/{image_id}/status", response_model=ImageRead)
def update_image_status(
    image_id: int, payload: ImageStatusUpdate, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return image_service.update_status(conn, image_id, payload.status)
    except ImageNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.get("/{image_id}/boxes", response_model=list[BoxRead])
def list_boxes(image_id: int, conn: sqlite3.Connection = Depends(get_connection)) -> list[dict]:
    try:
        return box_service.list_boxes(conn, image_id)
    finally:
        conn.close()


@router.post("/{image_id}/boxes", response_model=BoxRead)
def create_box(image_id: int, payload: BoxCreate, conn: sqlite3.Connection = Depends(get_connection)) -> dict:
    try:
        return box_service.create_box(conn, image_id, payload)
    finally:
        conn.close()
