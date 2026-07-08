from pathlib import Path

import pytest
from PIL import Image

from app.core.errors import LabelsDirectoryNotFoundError
from app.db import init_db
from app.schemas.box import BoxCreate
from app.services import box_service, label_import_service, project_service


def _make_project(conn, tmp_path: Path, images: dict[str, tuple[int, int]]) -> tuple[int, dict[str, int]]:
    """images: {filename: (width, height)}. Returns (storage_path_id, {filename: image_id})."""
    project_dir = tmp_path / "my-project"
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    for name, (w, h) in images.items():
        Image.new("RGB", (w, h)).save(images_dir / name)

    project = project_service.create_project(conn, "My Project", None, [str(project_dir)])
    detail = project_service.get_project_detail(conn, project["id"])
    storage_path_id = detail["storage_paths"][0]["id"]
    image_ids = {img["filename"]: img["id"] for img in detail["images"]}
    return storage_path_id, image_ids


def _write_label(tmp_path: Path, name: str, content: str) -> None:
    labels_dir = tmp_path / "my-project" / "labels"
    labels_dir.mkdir(exist_ok=True)
    (labels_dir / name).write_text(content)


def _image_status(conn, image_id: int) -> str:
    return conn.execute("SELECT status FROM images WHERE id = ?", (image_id,)).fetchone()[0]


def test_import_block_type_labels(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 200)})
    _write_label(tmp_path, "a.txt", "0 0.5 0.5 0.5 0.5\n1 0.25 0.25 0.1 0.1\n")

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    status = _image_status(conn, image_ids["a.jpg"])
    conn.close()

    assert result == {
        "imported_images": 1,
        "created_boxes": 2,
        "skipped_existing": 0,
        "missing_labels": 0,
        "invalid_lines": 0,
    }
    # class 0 -> guiding: cx=0.5,cy=0.5,w=0.5,h=0.5 on 100x200 -> x=25, y=50, w=50, h=100
    assert boxes[0]["block_type"] == "guiding"
    assert boxes[0]["x"] == pytest.approx(25)
    assert boxes[0]["y"] == pytest.approx(50)
    assert boxes[0]["w"] == pytest.approx(50)
    assert boxes[0]["h"] == pytest.approx(100)
    assert boxes[0]["deteriorations"] == ["normal"]
    # class 1 -> warning
    assert boxes[1]["block_type"] == "warning"
    assert status == "in_progress"


def test_import_deterioration_labels(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})
    # class 0 -> cracked, class 4 -> normal, class 5 -> worn-out
    _write_label(tmp_path, "a.txt", "0 0.5 0.5 0.2 0.2\n4 0.5 0.5 0.2 0.2\n5 0.5 0.5 0.2 0.2\n")

    result = label_import_service.import_labels(conn, storage_path_id, "deterioration")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["created_boxes"] == 3
    assert [b["deteriorations"] for b in boxes] == [["cracked"], ["normal"], ["worn-out"]]
    # 劣化モードの種別は guiding 固定
    assert all(b["block_type"] == "guiding" for b in boxes)


def test_import_skips_images_with_existing_boxes(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})
    box_service.create_box(
        conn, image_ids["a.jpg"], BoxCreate(x=1, y=1, w=5, h=5, block_type="guiding", deteriorations=["normal"])
    )
    _write_label(tmp_path, "a.txt", "0 0.5 0.5 0.2 0.2\n")

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["skipped_existing"] == 1
    assert result["created_boxes"] == 0
    assert len(boxes) == 1


def test_import_missing_labels_dir_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, _ = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})

    with pytest.raises(LabelsDirectoryNotFoundError):
        label_import_service.import_labels(conn, storage_path_id, "block_type")

    conn.close()


def test_import_counts_missing_label_files(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100), "b.jpg": (100, 100)})
    _write_label(tmp_path, "a.txt", "0 0.5 0.5 0.2 0.2\n")

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    status_b = _image_status(conn, image_ids["b.jpg"])
    conn.close()

    assert result["imported_images"] == 1
    assert result["missing_labels"] == 1
    # ラベルの無い画像のステータスは変わらない
    assert status_b == "unannotated"


def test_import_counts_invalid_lines_and_keeps_valid_ones(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})
    _write_label(
        tmp_path,
        "a.txt",
        "\n".join(
            [
                "0 0.5 0.5 0.2 0.2",  # valid
                "9 0.5 0.5 0.2 0.2",  # class out of range (block_type has 2 classes)
                "0 0.5 0.5",  # token count mismatch
                "x 0.5 0.5 0.2 0.2",  # non-numeric class
                "0 0.5 0.5 0 0.2",  # zero width
                "",  # blank line: ignored, not counted
            ]
        ),
    )

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["created_boxes"] == 1
    assert result["invalid_lines"] == 4
    assert len(boxes) == 1


def test_import_clamps_out_of_bounds_coordinates(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})
    # cx=0.9, w=0.4 -> x: 70..110 で右側が画像外 -> 70..100 (w=30) にクランプ
    _write_label(tmp_path, "a.txt", "0 0.9 0.5 0.4 0.2\n")

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["created_boxes"] == 1
    assert boxes[0]["x"] == pytest.approx(70)
    assert boxes[0]["w"] == pytest.approx(30)


def test_import_fully_out_of_bounds_line_is_invalid(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    storage_path_id, image_ids = _make_project(conn, tmp_path, {"a.jpg": (100, 100)})
    # 完全に画像外（クランプ後のサイズが0）
    _write_label(tmp_path, "a.txt", "0 2.0 2.0 0.2 0.2\n")

    result = label_import_service.import_labels(conn, storage_path_id, "block_type")
    boxes = box_service.list_boxes(conn, image_ids["a.jpg"])
    conn.close()

    assert result["created_boxes"] == 0
    assert result["invalid_lines"] == 1
    assert boxes == []
