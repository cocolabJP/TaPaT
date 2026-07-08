from pathlib import Path

import pytest
from PIL import Image

from app.core.errors import BoxNotFoundError
from app.db import init_db
from app.schemas.box import BoxCreate, BoxUpdate
from app.services import box_service, project_service


def _make_image(conn, tmp_path: Path) -> int:
    project_dir = tmp_path / "my-project"
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    Image.new("RGB", (100, 200)).save(images_dir / "a.jpg")
    project = project_service.create_project(conn, "My Project", None, [str(project_dir)])
    image_id = conn.execute("SELECT id FROM images WHERE project_id = ?", (project["id"],)).fetchone()[0]
    return image_id


def test_create_box_registers_deteriorations_and_updates_image_status(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)

    box = box_service.create_box(
        conn, image_id, BoxCreate(x=1, y=2, w=3, h=4, block_type="guiding", deteriorations=["normal"])
    )

    assert box["block_type"] == "guiding"
    assert box["deteriorations"] == ["normal"]

    status = conn.execute("SELECT status FROM images WHERE id = ?", (image_id,)).fetchone()[0]
    conn.close()
    assert status == "in_progress"


def test_create_box_normalizes_deteriorations(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)

    box = box_service.create_box(
        conn,
        image_id,
        BoxCreate(x=0, y=0, w=1, h=1, block_type="warning", deteriorations=["cracked", "normal"]),
    )
    conn.close()

    assert box["deteriorations"] == ["normal"]


def test_update_box_changes_fields(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    updated = box_service.update_box(conn, box["id"], BoxUpdate(x=10, y=20))
    conn.close()

    assert updated["x"] == 10
    assert updated["y"] == 20
    assert updated["w"] == 1


def test_update_box_missing_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(BoxNotFoundError):
        box_service.update_box(conn, 999, BoxUpdate(x=1))

    conn.close()


def test_delete_box_removes_it(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    box_service.delete_box(conn, box["id"])
    boxes = box_service.list_boxes(conn, image_id)
    conn.close()

    assert boxes == []


def test_set_deteriorations_toggle_removes_normal(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )

    updated = box_service.set_deteriorations(conn, box["id"], ["cracked", "dirty"])
    conn.close()

    assert updated["deteriorations"] == ["cracked", "dirty"]


def test_set_deteriorations_empty_falls_back_to_normal(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["cracked"])
    )

    updated = box_service.set_deteriorations(conn, box["id"], [])
    conn.close()

    assert updated["deteriorations"] == ["normal"]


def _image_status(conn, image_id: int) -> str:
    return conn.execute("SELECT status FROM images WHERE id = ?", (image_id,)).fetchone()[0]


def _mark_done(conn, image_id: int) -> None:
    conn.execute("UPDATE images SET status = 'done' WHERE id = ?", (image_id,))
    conn.commit()


def test_update_box_on_done_image_reverts_to_in_progress(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )
    _mark_done(conn, image_id)

    box_service.update_box(conn, box["id"], BoxUpdate(x=5))
    status = _image_status(conn, image_id)
    conn.close()

    assert status == "in_progress"


def test_delete_box_on_done_image_reverts_to_in_progress(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )
    _mark_done(conn, image_id)

    box_service.delete_box(conn, box["id"])
    status = _image_status(conn, image_id)
    conn.close()

    assert status == "in_progress"


def test_set_deteriorations_on_done_image_reverts_to_in_progress(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    image_id = _make_image(conn, tmp_path)
    box = box_service.create_box(
        conn, image_id, BoxCreate(x=0, y=0, w=1, h=1, block_type="guiding", deteriorations=["normal"])
    )
    _mark_done(conn, image_id)

    box_service.set_deteriorations(conn, box["id"], ["cracked"])
    status = _image_status(conn, image_id)
    conn.close()

    assert status == "in_progress"
