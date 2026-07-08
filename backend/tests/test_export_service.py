import io
import json
import zipfile
from pathlib import Path

import pytest
from PIL import Image

from app.core.errors import ProjectNotFoundError
from app.db import init_db
from app.schemas.box import BoxCreate
from app.services import box_service, export_service, project_service


def _make_project(conn, tmp_path: Path, filenames: list[str], size: tuple[int, int] = (100, 80)) -> dict[str, int]:
    project_dir = tmp_path / "my-project"
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    for name in filenames:
        Image.new("RGB", size).save(images_dir / name)

    project = project_service.create_project(conn, "My Project", None, [str(project_dir)])
    detail = project_service.get_project_detail(conn, project["id"])
    return project["id"], {img["filename"]: img["id"] for img in detail["images"]}


def _read_zip(zip_bytes: bytes) -> zipfile.ZipFile:
    return zipfile.ZipFile(io.BytesIO(zip_bytes))


def test_export_creates_images_and_annotations(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, image_ids = _make_project(conn, tmp_path, ["0001.jpg"], size=(200, 150))
    box_service.create_box(
        conn,
        image_ids["0001.jpg"],
        BoxCreate(x=120, y=330, w=250, h=180, block_type="guiding", deteriorations=["normal"]),
    )
    box_service.create_box(
        conn,
        image_ids["0001.jpg"],
        BoxCreate(x=420, y=280, w=260, h=170, block_type="warning", deteriorations=["cracked", "dirty"]),
    )

    zip_bytes = export_service.export_images_zip(conn, project_id, list(image_ids.values()))
    conn.close()

    zf = _read_zip(zip_bytes)
    names = zf.namelist()
    assert "images/0001.jpg" in names
    assert "annotations/0001.json" in names

    annotation = json.loads(zf.read("annotations/0001.json"))
    assert annotation["image"]["filename"] == "0001.jpg"
    assert annotation["image"]["width"] == 200
    assert annotation["image"]["height"] == 150
    assert annotation["image"]["gps"] == {"lat": "", "lon": ""}
    assert annotation["image"]["timestamp"] == ""
    assert annotation["annotations"] == [
        {"bbox": [120, 330, 250, 180], "attributes": {"block_type": "guiding", "deteriorations": []}},
        {
            "bbox": [420, 280, 260, 170],
            "attributes": {"block_type": "warning", "deteriorations": ["cracked", "dirty"]},
        },
    ]


def test_export_only_includes_selected_images(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, image_ids = _make_project(conn, tmp_path, ["a.jpg", "b.jpg"])

    zip_bytes = export_service.export_images_zip(conn, project_id, [image_ids["a.jpg"]])
    conn.close()

    names = _read_zip(zip_bytes).namelist()
    assert "images/a.jpg" in names
    assert "images/b.jpg" not in names


def test_export_ignores_image_ids_from_other_projects(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_a_id, image_ids_a = _make_project(conn, tmp_path, ["a.jpg"])

    (tmp_path / "other-project" / "images").mkdir(parents=True)
    Image.new("RGB", (10, 10)).save(tmp_path / "other-project" / "images" / "b.jpg")
    project_b = project_service.create_project(conn, "Other", None, [str(tmp_path / "other-project")])
    detail_b = project_service.get_project_detail(conn, project_b["id"])
    image_id_b = detail_b["images"][0]["id"]

    zip_bytes = export_service.export_images_zip(conn, project_a_id, [image_ids_a["a.jpg"], image_id_b])
    conn.close()

    names = _read_zip(zip_bytes).namelist()
    assert "images/a.jpg" in names
    assert "images/b.jpg" not in names


def test_export_missing_project_raises(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")

    with pytest.raises(ProjectNotFoundError):
        export_service.export_images_zip(conn, 999, [1])

    conn.close()


def test_export_disambiguates_duplicate_filenames_across_directories(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    dir_a = tmp_path / "dir-a" / "images"
    dir_b = tmp_path / "dir-b" / "images"
    dir_a.mkdir(parents=True)
    dir_b.mkdir(parents=True)
    Image.new("RGB", (10, 10)).save(dir_a / "same.jpg")
    Image.new("RGB", (10, 10)).save(dir_b / "same.jpg")

    project = project_service.create_project(
        conn, "Multi Dir", None, [str(tmp_path / "dir-a"), str(tmp_path / "dir-b")]
    )
    detail = project_service.get_project_detail(conn, project["id"])
    image_ids = [img["id"] for img in detail["images"]]
    assert len(image_ids) == 2

    zip_bytes = export_service.export_images_zip(conn, project["id"], image_ids)
    conn.close()

    names = _read_zip(zip_bytes).namelist()
    image_entries = [n for n in names if n.startswith("images/")]
    annotation_entries = [n for n in names if n.startswith("annotations/")]
    assert len(image_entries) == 2
    assert len(set(image_entries)) == 2  # 衝突せず両方保持されている
    assert len(annotation_entries) == 2
    assert len(set(annotation_entries)) == 2


def test_export_skips_missing_files_without_error(tmp_path: Path) -> None:
    conn = init_db(tmp_path / "db" / "annotations.db")
    project_id, image_ids = _make_project(conn, tmp_path, ["a.jpg"])
    # 元画像を削除（ファイルシステム上から消える状況を再現）
    (tmp_path / "my-project" / "images" / "a.jpg").unlink()

    zip_bytes = export_service.export_images_zip(conn, project_id, list(image_ids.values()))
    conn.close()

    names = _read_zip(zip_bytes).namelist()
    assert names == []
