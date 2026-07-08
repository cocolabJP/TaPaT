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


def _create_project_with_image(client: TestClient, tmp_path: Path) -> tuple[int, int]:
    project_dir = tmp_path / "my-project"
    images_dir = project_dir / "images"
    images_dir.mkdir(parents=True)
    Image.new("RGB", (100, 200)).save(images_dir / "a.jpg")

    project = client.post(
        "/api/projects", json={"name": "My Project", "folder_paths": [str(project_dir)]}
    ).json()
    detail = client.get(f"/api/projects/{project['id']}").json()
    return project["id"], detail["images"][0]["id"]


def test_get_image_file_returns_binary(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)

    response = client.get(f"/api/images/{image_id}/file")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"


def test_get_image_file_missing_returns_404(client: TestClient) -> None:
    response = client.get("/api/images/999/file")

    assert response.status_code == 404


def test_create_and_list_boxes(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)

    create_response = client.post(
        f"/api/images/{image_id}/boxes",
        json={"x": 1, "y": 2, "w": 3, "h": 4, "block_type": "guiding", "deteriorations": ["normal"]},
    )
    assert create_response.status_code == 200
    box = create_response.json()
    assert box["block_type"] == "guiding"

    list_response = client.get(f"/api/images/{image_id}/boxes")
    assert list_response.status_code == 200
    assert len(list_response.json()) == 1


def test_update_box(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)
    box = client.post(
        f"/api/images/{image_id}/boxes",
        json={"x": 1, "y": 2, "w": 3, "h": 4, "block_type": "guiding", "deteriorations": ["normal"]},
    ).json()

    response = client.patch(f"/api/boxes/{box['id']}", json={"x": 99})

    assert response.status_code == 200
    assert response.json()["x"] == 99


def test_delete_box(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)
    box = client.post(
        f"/api/images/{image_id}/boxes",
        json={"x": 1, "y": 2, "w": 3, "h": 4, "block_type": "guiding", "deteriorations": ["normal"]},
    ).json()

    response = client.delete(f"/api/boxes/{box['id']}")
    assert response.status_code == 204

    list_response = client.get(f"/api/images/{image_id}/boxes")
    assert list_response.json() == []


def test_update_deteriorations(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)
    box = client.post(
        f"/api/images/{image_id}/boxes",
        json={"x": 1, "y": 2, "w": 3, "h": 4, "block_type": "guiding", "deteriorations": ["normal"]},
    ).json()

    response = client.put(f"/api/boxes/{box['id']}/deteriorations", json={"deteriorations": ["cracked"]})

    assert response.status_code == 200
    assert response.json()["deteriorations"] == ["cracked"]


def test_update_box_missing_returns_404(client: TestClient) -> None:
    response = client.patch("/api/boxes/999", json={"x": 1})

    assert response.status_code == 404


def test_update_image_status(client: TestClient, tmp_path: Path) -> None:
    project_id, image_id = _create_project_with_image(client, tmp_path)

    response = client.patch(f"/api/images/{image_id}/status", json={"status": "done"})

    assert response.status_code == 200
    assert response.json()["status"] == "done"

    detail = client.get(f"/api/projects/{project_id}").json()
    assert detail["images"][0]["status"] == "done"


def test_update_image_status_invalid_value_returns_422(client: TestClient, tmp_path: Path) -> None:
    _, image_id = _create_project_with_image(client, tmp_path)

    response = client.patch(f"/api/images/{image_id}/status", json={"status": "preannotated"})

    assert response.status_code == 422


def test_update_image_status_missing_returns_404(client: TestClient) -> None:
    response = client.patch("/api/images/999/status", json={"status": "done"})

    assert response.status_code == 404


def test_box_edit_on_done_image_reverts_status(client: TestClient, tmp_path: Path) -> None:
    project_id, image_id = _create_project_with_image(client, tmp_path)
    box = client.post(
        f"/api/images/{image_id}/boxes",
        json={"x": 1, "y": 2, "w": 3, "h": 4, "block_type": "guiding", "deteriorations": ["normal"]},
    ).json()
    client.patch(f"/api/images/{image_id}/status", json={"status": "done"})

    client.patch(f"/api/boxes/{box['id']}", json={"x": 50})

    detail = client.get(f"/api/projects/{project_id}").json()
    assert detail["images"][0]["status"] == "in_progress"
