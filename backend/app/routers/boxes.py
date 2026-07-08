import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response

from app.core.errors import BoxNotFoundError
from app.db import get_connection
from app.schemas.box import BoxRead, BoxUpdate, DeteriorationsUpdate
from app.services import box_service

router = APIRouter(prefix="/api/boxes", tags=["boxes"])


@router.patch("/{box_id}", response_model=BoxRead)
def update_box(box_id: int, payload: BoxUpdate, conn: sqlite3.Connection = Depends(get_connection)) -> dict:
    try:
        return box_service.update_box(conn, box_id, payload)
    except BoxNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.delete("/{box_id}", status_code=204)
def delete_box(box_id: int, conn: sqlite3.Connection = Depends(get_connection)) -> Response:
    try:
        box_service.delete_box(conn, box_id)
        return Response(status_code=204)
    except BoxNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()


@router.put("/{box_id}/deteriorations", response_model=BoxRead)
def update_deteriorations(
    box_id: int, payload: DeteriorationsUpdate, conn: sqlite3.Connection = Depends(get_connection)
) -> dict:
    try:
        return box_service.set_deteriorations(conn, box_id, payload.deteriorations)
    except BoxNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    finally:
        conn.close()
