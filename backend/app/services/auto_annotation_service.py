import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Literal

import cv2
import numpy as np
from PIL import Image

from app.core.errors import AnnotationJobNotFoundError, ProjectNotFoundError, StoragePathNotFoundError
from app.core.labels import BLOCK_TYPES, NORMAL
from app.db import get_connection
from app.repositories import annotation_job_repo, box_repo, image_repo, project_repo, storage_path_repo

JobKind = Literal["detect", "classify"]
DetectFn = Callable[[np.ndarray], list[tuple[float, float, float, float]]]
ClassifyFn = Callable[[Image.Image, list[tuple[float, float, float, float]]], list[int]]

# UIに直接表示される数少ないバックエンド発のメッセージ。TAPAT_LOCALE（フロントの
# import.meta.env.TAPAT_LOCALE と同じ環境変数）に合わせて日英を切り替える。
_DETECT_LOAD_FAILED = {
    "ja": "検出ロジックの読み込みに失敗しました",
    "en": "Failed to load the detection logic",
}
_CLASSIFY_LOAD_FAILED = {
    "ja": "種別分類ロジックの読み込みに失敗しました",
    "en": "Failed to load the classification logic",
}


def _locale() -> str:
    return "en" if os.environ.get("TAPAT_LOCALE") == "en" else "ja"


def _connection_db_path(conn: sqlite3.Connection) -> str:
    # バックグラウンドスレッド用に、リクエストが実際に使っているDBファイルのパスを
    # 接続自体から取得する。get_connection() の既定値（本番DB）に頼ると、
    # テストやTAPAT_DB_PATHでの隔離を無視して本番DBに接続してしまうため。
    row = conn.execute("PRAGMA database_list").fetchone()
    return row["file"]


def _resolve_target_images(
    conn: sqlite3.Connection,
    project_id: int,
    storage_path_id: int | None,
    image_ids: list[int] | None,
) -> list[dict]:
    if storage_path_id is not None:
        storage_path = storage_path_repo.get_storage_path(conn, storage_path_id)
        if storage_path is None:
            raise StoragePathNotFoundError(storage_path_id)
        return image_repo.list_images_by_storage_path(conn, storage_path_id)

    valid_ids = image_repo.filter_image_ids_by_project(conn, project_id, image_ids or [])
    images = [image_repo.get_image(conn, image_id) for image_id in valid_ids]
    return [image for image in images if image is not None]


def start_job(
    conn: sqlite3.Connection,
    project_id: int,
    *,
    kind: JobKind = "detect",
    storage_path_id: int | None = None,
    image_ids: list[int] | None = None,
    detect_fn: DetectFn | None = None,
    classify_fn: ClassifyFn | None = None,
) -> dict:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)

    images = _resolve_target_images(conn, project_id, storage_path_id, image_ids)

    now = datetime.now(timezone.utc).isoformat()
    job_id = annotation_job_repo.insert_job(conn, project_id, kind, len(images), now)
    conn.commit()

    target_image_ids = [image["id"] for image in images]
    db_path = _connection_db_path(conn)
    thread = threading.Thread(
        target=_run_job_in_new_connection,
        args=(db_path, job_id, (target_image_ids, kind, detect_fn, classify_fn)),
        daemon=True,
    )
    thread.start()

    return annotation_job_repo.get_job(conn, job_id)


def get_job(conn: sqlite3.Connection, job_id: int) -> dict:
    job = annotation_job_repo.get_job(conn, job_id)
    if job is None:
        raise AnnotationJobNotFoundError(job_id)
    return job


def _run_job_in_new_connection(
    db_path: str, job_id: int, args: tuple[list[int], JobKind, DetectFn | None, ClassifyFn | None]
) -> None:
    # ジョブはリクエストのライフサイクルとは独立したバックグラウンドスレッドで動くため、
    # リクエストスコープの接続とは別に、同じDBファイルへの自分専用のSQLite接続を開く。
    image_ids, kind, detect_fn, classify_fn = args
    conn = get_connection(Path(db_path))
    try:
        run_job(conn, job_id, image_ids, kind, detect_fn=detect_fn, classify_fn=classify_fn)
    finally:
        conn.close()


def run_job(
    conn: sqlite3.Connection,
    job_id: int,
    image_ids: list[int],
    kind: JobKind,
    *,
    detect_fn: DetectFn | None = None,
    classify_fn: ClassifyFn | None = None,
) -> None:
    """ジョブ本体の処理。同期的に実行するため、テストでは直接呼び出して検証できる。"""
    if kind == "classify":
        _run_classify(conn, job_id, image_ids, classify_fn)
    else:
        _run_detect(conn, job_id, image_ids, detect_fn)


def _run_detect(conn: sqlite3.Connection, job_id: int, image_ids: list[int], detect_fn: DetectFn | None) -> None:
    if detect_fn is None:
        # detection.py はGit管理外（実体が無い環境がある）のため、ここで遅延importし、
        # 失敗時はアプリ起動ではなくこのジョブだけを失敗させる。
        try:
            from app.inference.detection import detect_boxes as detect_fn
        except Exception as e:
            _fail_job(conn, job_id, f"{_DETECT_LOAD_FAILED[_locale()]}: {e}")
            return

    _set_status(conn, job_id, "running")

    processed = 0
    created_boxes = 0
    skipped_existing = 0

    try:
        for image_id in image_ids:
            image = image_repo.get_image(conn, image_id)
            if image is None:
                processed += 1
                _update_progress(conn, job_id, processed, created_boxes, skipped_existing)
                continue

            if box_repo.list_boxes_by_image(conn, image_id):
                skipped_existing += 1
                processed += 1
                _update_progress(conn, job_id, processed, created_boxes, skipped_existing)
                continue

            storage_path = storage_path_repo.get_storage_path(conn, image["storage_path_id"])
            file_path = Path(storage_path["path"]) / image["relative_path"]
            image_bgr = cv2.imread(str(file_path))

            if image_bgr is not None:
                boxes = detect_fn(image_bgr)
                now = datetime.now(timezone.utc).isoformat()
                for x, y, w, h in boxes:
                    box_id = box_repo.insert_box(conn, image_id, x, y, w, h, "guiding", now)
                    box_repo.set_deteriorations(conn, box_id, [NORMAL])
                    created_boxes += 1
                if boxes:
                    image_repo.update_image_status(conn, image_id, "in_progress", now)

            processed += 1
            _update_progress(conn, job_id, processed, created_boxes, skipped_existing)

        _set_status(conn, job_id, "done")
    except Exception as e:
        _fail_job(conn, job_id, str(e))


def _run_classify(
    conn: sqlite3.Connection, job_id: int, image_ids: list[int], classify_fn: ClassifyFn | None
) -> None:
    if classify_fn is None:
        # classify.py もGit管理外のため、detection.py と同様に遅延importする。
        try:
            from app.inference.classify import classify_block_types as classify_fn
        except Exception as e:
            _fail_job(conn, job_id, f"{_CLASSIFY_LOAD_FAILED[_locale()]}: {e}")
            return

    _set_status(conn, job_id, "running")

    processed = 0
    updated_boxes = 0
    skipped_done = 0

    try:
        for image_id in image_ids:
            image = image_repo.get_image(conn, image_id)
            if image is None:
                processed += 1
                _update_progress(conn, job_id, processed, updated_boxes, skipped_done)
                continue

            # done（ユーザー確認済み）の画像は種別を上書きしない。
            if image["status"] == "done":
                skipped_done += 1
                processed += 1
                _update_progress(conn, job_id, processed, updated_boxes, skipped_done)
                continue

            boxes = box_repo.list_boxes_by_image(conn, image_id)
            if not boxes:
                processed += 1
                _update_progress(conn, job_id, processed, updated_boxes, skipped_done)
                continue

            storage_path = storage_path_repo.get_storage_path(conn, image["storage_path_id"])
            file_path = Path(storage_path["path"]) / image["relative_path"]

            try:
                pil_image = Image.open(file_path).convert("RGB")
            except OSError:
                processed += 1
                _update_progress(conn, job_id, processed, updated_boxes, skipped_done)
                continue

            boxes_xyxy = [(box["x"], box["y"], box["x"] + box["w"], box["y"] + box["h"]) for box in boxes]
            classes = classify_fn(pil_image, boxes_xyxy)

            now = datetime.now(timezone.utc).isoformat()
            for box, cls in zip(boxes, classes, strict=True):
                box_repo.update_box(conn, box["id"], {"block_type": BLOCK_TYPES[cls]}, now)
                updated_boxes += 1

            processed += 1
            _update_progress(conn, job_id, processed, updated_boxes, skipped_done)

        _set_status(conn, job_id, "done")
    except Exception as e:
        _fail_job(conn, job_id, str(e))


def _update_progress(
    conn: sqlite3.Connection, job_id: int, processed: int, created_boxes: int, skipped_existing: int
) -> None:
    now = datetime.now(timezone.utc).isoformat()
    annotation_job_repo.update_job(
        conn,
        job_id,
        {"processed_images": processed, "created_boxes": created_boxes, "skipped_existing": skipped_existing},
        now,
    )
    conn.commit()


def _set_status(conn: sqlite3.Connection, job_id: int, status: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    annotation_job_repo.update_job(conn, job_id, {"status": status}, now)
    conn.commit()


def _fail_job(conn: sqlite3.Connection, job_id: int, message: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    annotation_job_repo.update_job(conn, job_id, {"status": "failed", "error_message": message}, now)
    conn.commit()
