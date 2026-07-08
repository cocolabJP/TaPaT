import io
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.db import get_connection, init_db
from app.main import app


@pytest.fixture
def client(tmp_path: Path):
    db_path = tmp_path / "db" / "annotations.db"
    init_db(db_path).close()

    def override_get_connection():
        return get_connection(db_path)

    app.dependency_overrides[get_connection] = override_get_connection
    yield TestClient(app)
    app.dependency_overrides.clear()


def _make_project_folder(tmp_path: Path, dir_name: str = "my-project", filename: str = "a.jpg") -> Path:
    project_dir = tmp_path / dir_name
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    Image.new("RGB", (10, 20)).save(images_dir / filename)
    return project_dir


def test_post_projects_creates_project(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)

    response = client.post(
        "/api/projects",
        json={"name": "My Project", "description": "desc", "folder_paths": [str(project_dir)]},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "My Project"
    assert body["description"] == "desc"
    assert body["image_count"] == 1


def test_post_projects_without_folder_paths(client: TestClient) -> None:
    response = client.post("/api/projects", json={"name": "No Storage Yet"})

    assert response.status_code == 200
    body = response.json()
    assert body["image_count"] == 0


def test_post_projects_missing_images_dir_returns_400(client: TestClient, tmp_path: Path) -> None:
    response = client.post(
        "/api/projects", json={"name": "No Images", "folder_paths": [str(tmp_path / "missing")]}
    )

    assert response.status_code == 400


def test_get_projects_lists_created_projects(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    client.post("/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]})

    response = client.get("/api/projects")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["name"] == "My Project"


def test_get_project_returns_detail_with_images_and_storage_paths(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()

    response = client.get(f"/api/projects/{created['id']}")

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "My Project"
    assert len(body["images"]) == 1
    assert body["images"][0]["filename"] == "a.jpg"
    assert body["images"][0]["status"] == "unannotated"
    assert len(body["storage_paths"]) == 1
    assert body["storage_paths"][0]["path"] == str(project_dir)


def test_get_project_missing_returns_404(client: TestClient) -> None:
    response = client.get("/api/projects/999")

    assert response.status_code == 404


def test_patch_project_renames_and_updates_description(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()

    response = client.patch(
        f"/api/projects/{created['id']}", json={"name": "Renamed", "description": "new desc"}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Renamed"
    assert body["description"] == "new desc"


def test_patch_project_missing_returns_404(client: TestClient) -> None:
    response = client.patch("/api/projects/999", json={"name": "x"})

    assert response.status_code == 404


def test_delete_project_removes_it(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()

    response = client.delete(f"/api/projects/{created['id']}")
    assert response.status_code == 204

    list_response = client.get("/api/projects")
    assert list_response.json() == []


def test_delete_project_missing_returns_404(client: TestClient) -> None:
    response = client.delete("/api/projects/999")

    assert response.status_code == 404


def test_post_storage_path_adds_directory(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    new_dir = _make_project_folder(tmp_path, dir_name="dir-b", filename="b.jpg")

    response = client.post(f"/api/projects/{created['id']}/storage-paths", json={"path": str(new_dir)})

    assert response.status_code == 200
    assert response.json()["path"] == str(new_dir)

    detail = client.get(f"/api/projects/{created['id']}").json()
    assert len(detail["storage_paths"]) == 2
    assert len(detail["images"]) == 2


def test_post_storage_path_missing_project_returns_404(client: TestClient, tmp_path: Path) -> None:
    response = client.post("/api/projects/999/storage-paths", json={"path": str(tmp_path)})

    assert response.status_code == 404


def test_post_storage_path_missing_images_dir_returns_400(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()

    response = client.post(
        f"/api/projects/{created['id']}/storage-paths", json={"path": str(tmp_path / "missing")}
    )

    assert response.status_code == 400


def test_rescan_preview_and_apply(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    storage_path_id = client.get(f"/api/projects/{created['id']}").json()["storage_paths"][0]["id"]

    Image.new("RGB", (10, 20)).save(project_dir / "images" / "b.jpg")

    preview = client.get(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/rescan/preview"
    )
    assert preview.status_code == 200
    assert preview.json()["added"] == ["images/b.jpg"]

    detail_before_apply = client.get(f"/api/projects/{created['id']}").json()
    assert len(detail_before_apply["images"]) == 1

    apply_response = client.post(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/rescan"
    )
    assert apply_response.status_code == 200
    assert apply_response.json()["added"] == ["images/b.jpg"]

    detail_after_apply = client.get(f"/api/projects/{created['id']}").json()
    assert len(detail_after_apply["images"]) == 2


def test_rescan_missing_storage_path_returns_404(client: TestClient) -> None:
    response = client.post("/api/projects/1/storage-paths/999/rescan")

    assert response.status_code == 404


def test_delete_storage_path_removes_it(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    storage_path_id = client.get(f"/api/projects/{created['id']}").json()["storage_paths"][0]["id"]

    response = client.delete(f"/api/projects/{created['id']}/storage-paths/{storage_path_id}")
    assert response.status_code == 204

    detail = client.get(f"/api/projects/{created['id']}").json()
    assert detail["storage_paths"] == []
    assert detail["images"] == []


def test_delete_storage_path_missing_returns_404(client: TestClient) -> None:
    response = client.delete("/api/projects/1/storage-paths/999")

    assert response.status_code == 404


def test_bulk_delete_images_removes_selected_images(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    Image.new("RGB", (10, 20)).save(project_dir / "images" / "b.jpg")
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    detail = client.get(f"/api/projects/{created['id']}").json()
    target_id = next(img["id"] for img in detail["images"] if img["filename"] == "a.jpg")

    response = client.post(
        f"/api/projects/{created['id']}/images/bulk-delete", json={"image_ids": [target_id]}
    )

    assert response.status_code == 204
    remaining = client.get(f"/api/projects/{created['id']}").json()["images"]
    assert [img["filename"] for img in remaining] == ["b.jpg"]


def test_bulk_delete_images_missing_project_returns_404(client: TestClient) -> None:
    response = client.post("/api/projects/999/images/bulk-delete", json={"image_ids": [1]})

    assert response.status_code == 404


def test_import_labels_creates_boxes(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    labels_dir = project_dir / "labels"
    labels_dir.mkdir()
    (labels_dir / "a.txt").write_text("0 0.5 0.5 0.5 0.5\n")
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    detail = client.get(f"/api/projects/{created['id']}").json()
    storage_path_id = detail["storage_paths"][0]["id"]
    image_id = detail["images"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/import-labels",
        json={"label_kind": "block_type"},
    )

    assert response.status_code == 200
    assert response.json()["created_boxes"] == 1
    boxes = client.get(f"/api/images/{image_id}/boxes").json()
    assert len(boxes) == 1
    assert boxes[0]["block_type"] == "guiding"
    updated = client.get(f"/api/projects/{created['id']}").json()
    assert updated["images"][0]["status"] == "in_progress"


def test_import_labels_missing_storage_path_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/projects/1/storage-paths/999/import-labels", json={"label_kind": "block_type"}
    )

    assert response.status_code == 404


def test_import_labels_missing_labels_dir_returns_400(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    storage_path_id = client.get(f"/api/projects/{created['id']}").json()["storage_paths"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/import-labels",
        json={"label_kind": "block_type"},
    )

    assert response.status_code == 400


def test_import_labels_invalid_kind_returns_422(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    storage_path_id = client.get(f"/api/projects/{created['id']}").json()["storage_paths"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/import-labels",
        json={"label_kind": "bogus"},
    )

    assert response.status_code == 422


def test_auto_annotate_storage_path_missing_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/projects/1/storage-paths/999/auto-annotate", json={}
    )

    assert response.status_code == 404


def test_auto_annotate_images_missing_project_returns_404(client: TestClient) -> None:
    response = client.post("/api/projects/999/auto-annotate", json={"image_ids": [1]})

    assert response.status_code == 404


def test_auto_annotate_images_creates_pending_job(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    image_id = client.get(f"/api/projects/{created['id']}").json()["images"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/auto-annotate", json={"image_ids": [image_id]}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total_images"] == 1
    assert body["kind"] == "detect"
    assert body["status"] in ("pending", "running", "done", "failed")


def test_auto_annotate_images_with_classify_kind(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    image_id = client.get(f"/api/projects/{created['id']}").json()["images"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/auto-annotate",
        json={"image_ids": [image_id], "kind": "classify"},
    )

    assert response.status_code == 200
    assert response.json()["kind"] == "classify"


def test_auto_annotate_storage_path_with_classify_kind(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    storage_path_id = client.get(f"/api/projects/{created['id']}").json()["storage_paths"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/storage-paths/{storage_path_id}/auto-annotate",
        json={"kind": "classify"},
    )

    assert response.status_code == 200
    assert response.json()["kind"] == "classify"


def test_get_annotation_job_missing_returns_404(client: TestClient) -> None:
    response = client.get("/api/projects/1/annotation-jobs/999")

    assert response.status_code == 404


def test_get_annotation_job_after_creation(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    image_id = client.get(f"/api/projects/{created['id']}").json()["images"][0]["id"]
    job_id = client.post(
        f"/api/projects/{created['id']}/auto-annotate", json={"image_ids": [image_id]}
    ).json()["id"]

    response = client.get(f"/api/projects/{created['id']}/annotation-jobs/{job_id}")

    assert response.status_code == 200
    assert response.json()["id"] == job_id


def test_export_images_returns_zip(client: TestClient, tmp_path: Path) -> None:
    project_dir = _make_project_folder(tmp_path)
    created = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    image_id = client.get(f"/api/projects/{created['id']}").json()["images"][0]["id"]

    response = client.post(
        f"/api/projects/{created['id']}/export", json={"image_ids": [image_id]}
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"

    zf = zipfile.ZipFile(io.BytesIO(response.content))
    assert "images/a.jpg" in zf.namelist()
    assert "annotations/a.json" in zf.namelist()


def test_export_images_missing_project_returns_404(client: TestClient) -> None:
    response = client.post("/api/projects/999/export", json={"image_ids": [1]})

    assert response.status_code == 404
