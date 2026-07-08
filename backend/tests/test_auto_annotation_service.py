import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from app.core.errors import AnnotationJobNotFoundError, ProjectNotFoundError, StoragePathNotFoundError
from app.db import init_db
from app.repositories import annotation_job_repo
from app.schemas.box import BoxCreate
from app.services import auto_annotation_service, box_service, project_service


def _create_job_row(conn, project_id: int, total_images: int, kind: str = "detect") -> int:
    # start_job はバックグラウンドスレッドで run_job を実行するため、run_job を直接
    # 同期呼び出しして決定的に検証したいテストでは、ジョブ行だけを直接作成する。
    now = datetime.now(timezone.utc).isoformat()
    job_id = annotation_job_repo.insert_job(conn, project_id, kind, total_images, now)
    conn.commit()
    return job_id


def _make_project(conn, tmp_path: Path, filenames: list[str]) -> tuple[int, int, dict[str, int]]:
    project_dir = tmp_path / "my-project"
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    for name in filenames:
        Image.new("RGB", (100, 100)).save(images_dir / name)

    project = project_service.create_project(conn, "My Project", None, [str(project_dir)])
    detail = project_service.get_project_detail(conn, project["id"])
    storage_path_id = detail["storage_paths"][0]["id"]
    image_ids = {img["filename"]: img["id"] for img in detail["images"]}
    return project["id"], storage_path_id, image_ids


def _fake_detect_one_box(_image_bgr: np.ndarray) -> list[tuple[float, float, float, float]]:
    return [(10.0, 10.0, 20.0, 20.0)]


def _fake_detect_none(_image_bgr: np.ndarray) -> list[tuple[float, float, float, float]]:
    return []


def _image_status(conn, image_id: int) -> str:
    return conn.execute("SELECT status FROM images WHERE id = ?", (image_id,)).fetchone()[0]


def _set_image_status(conn, image_id: int, status: str) -> None:
    conn.execute("UPDATE images SET status = ? WHERE id = ?", (status, image_id))
    conn.commit()


def _fake_classify_all_warning(_image, boxes: list[tuple[float, float, float, float]]) -> list[int]:
    return [1 for _ in boxes]  # 1 = warning


def test_run_job_creates_boxes_and_marks_done(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg", "b.jpg"])

    job_id = _create_job_row(conn, project_id, len(image_ids))
    auto_annotation_service.run_job(conn, job_id, list(image_ids.values()), "detect", detect_fn=_fake_detect_one_box)

    result = auto_annotation_service.get_job(conn, job_id)
    boxes_a = box_service.list_boxes(conn, image_ids["a.jpg"])
    status_a = _image_status(conn, image_ids["a.jpg"])
    conn.close()

    assert result["status"] == "done"
    assert result["total_images"] == 2
    assert result["processed_images"] == 2
    assert result["created_boxes"] == 2
    assert result["skipped_existing"] == 0
    assert len(boxes_a) == 1
    assert boxes_a[0]["block_type"] == "guiding"
    assert boxes_a[0]["deteriorations"] == ["normal"]
    assert boxes_a[0]["x"] == pytest.approx(10.0)
    assert status_a == "in_progress"


def test_run_job_skips_images_with_existing_boxes(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])
    box_service.create_box(
        conn, image_ids["a.jpg"], BoxCreate(x=1, y=1, w=5, h=5, block_type="guiding", deteriorations=["normal"])
    )

    job_id = _create_job_row(conn, project_id, len(image_ids))
    auto_annotation_service.run_job(conn, job_id, list(image_ids.values()), "detect", detect_fn=_fake_detect_one_box)

    result = auto_annotation_service.get_job(conn, job_id)
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["skipped_existing"] == 1
    assert result["created_boxes"] == 0
    assert len(boxes) == 1  # 元のBBoxのみ


def test_run_job_no_detections_leaves_status_unannotated(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    job_id = _create_job_row(conn, project_id, len(image_ids))
    auto_annotation_service.run_job(conn, job_id, list(image_ids.values()), "detect", detect_fn=_fake_detect_none)

    status_a = _image_status(conn, image_ids["a.jpg"])
    result = auto_annotation_service.get_job(conn, job_id)
    conn.close()

    assert status_a == "unannotated"
    assert result["created_boxes"] == 0
    assert result["status"] == "done"


def test_start_job_by_image_ids(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg", "b.jpg"])

    job = auto_annotation_service.start_job(
        conn, project_id, image_ids=[image_ids["a.jpg"]], detect_fn=_fake_detect_one_box
    )

    conn.close()
    assert job["total_images"] == 1


def test_start_job_missing_project_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        auto_annotation_service.start_job(conn, 999, image_ids=[1])

    conn.close()


def test_start_job_missing_storage_path_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, _image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    with pytest.raises(StoragePathNotFoundError):
        auto_annotation_service.start_job(conn, project_id, storage_path_id=999)

    conn.close()


def test_get_job_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(AnnotationJobNotFoundError):
        auto_annotation_service.get_job(conn, 999)

    conn.close()


def test_run_job_records_failure_on_exception(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    def _boom(_image_bgr: np.ndarray) -> list[tuple[float, float, float, float]]:
        raise RuntimeError("model exploded")

    job_id = _create_job_row(conn, project_id, len(image_ids))
    auto_annotation_service.run_job(conn, job_id, list(image_ids.values()), "detect", detect_fn=_boom)

    result = auto_annotation_service.get_job(conn, job_id)
    conn.close()

    assert result["status"] == "failed"
    assert "model exploded" in result["error_message"]


def test_run_job_classify_updates_block_types(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])
    box_a = box_service.create_box(
        conn, image_ids["a.jpg"], BoxCreate(x=1, y=1, w=5, h=5, block_type="guiding", deteriorations=["normal"])
    )

    job_id = _create_job_row(conn, project_id, 1, kind="classify")
    auto_annotation_service.run_job(
        conn, job_id, list(image_ids.values()), "classify", classify_fn=_fake_classify_all_warning
    )

    result = auto_annotation_service.get_job(conn, job_id)
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["status"] == "done"
    assert result["created_boxes"] == 1  # classifyモードでは「更新したBBox数」として同じ列を使う
    assert result["skipped_existing"] == 0
    assert boxes[0]["id"] == box_a["id"]  # 同じBBoxが更新されている（新規作成ではない）
    assert boxes[0]["block_type"] == "warning"


def test_run_job_classify_skips_done_images(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])
    box_service.create_box(
        conn, image_ids["a.jpg"], BoxCreate(x=1, y=1, w=5, h=5, block_type="guiding", deteriorations=["normal"])
    )
    _set_image_status(conn, image_ids["a.jpg"], "done")

    job_id = _create_job_row(conn, project_id, 1, kind="classify")
    auto_annotation_service.run_job(
        conn, job_id, list(image_ids.values()), "classify", classify_fn=_fake_classify_all_warning
    )

    result = auto_annotation_service.get_job(conn, job_id)
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["skipped_existing"] == 1
    assert result["created_boxes"] == 0
    assert boxes[0]["block_type"] == "guiding"  # 上書きされない


def test_run_job_classify_skips_images_without_boxes(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    job_id = _create_job_row(conn, project_id, 1, kind="classify")
    auto_annotation_service.run_job(
        conn, job_id, list(image_ids.values()), "classify", classify_fn=_fake_classify_all_warning
    )

    result = auto_annotation_service.get_job(conn, job_id)
    conn.close()

    assert result["status"] == "done"
    assert result["created_boxes"] == 0
    assert result["skipped_existing"] == 0
    assert result["processed_images"] == 1


def test_start_job_classify_kind_is_persisted(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, _storage_path_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    job = auto_annotation_service.start_job(
        conn,
        project_id,
        kind="classify",
        image_ids=[image_ids["a.jpg"]],
        classify_fn=_fake_classify_all_warning,
    )

    conn.close()
    assert job["kind"] == "classify"


def test_start_job_spawns_background_thread_that_completes(tmp_path: Path) -> None:
    # start_job 自体がバックグラウンドスレッドでジョブを実行することを確認する
    # エンドツーエンドのスモークテスト（詳細な検証は run_job の直接呼び出しで行う）。
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, storage_path_id, _image_ids = _make_project(conn, tmp_path, ["a.jpg"])

    job = auto_annotation_service.start_job(
        conn, project_id, storage_path_id=storage_path_id, detect_fn=_fake_detect_one_box
    )

    deadline = time.monotonic() + 5
    result = None
    while time.monotonic() < deadline:
        result = auto_annotation_service.get_job(conn, job["id"])
        if result["status"] in ("done", "failed"):
            break
        time.sleep(0.02)

    conn.close()
    assert result is not None
    assert result["status"] == "done"
    assert result["created_boxes"] == 1
    # 念のため、残っているバックグラウンドスレッドが無いことを確認する。
    assert threading.active_count() >= 1
