import io
import json
import zipfile
from pathlib import Path

from app.core.errors import ProjectNotFoundError
from app.core.labels import NORMAL
from app.repositories import image_repo, project_repo, storage_path_repo
from app.services import box_service


def _export_deteriorations(deteriorations: list[str]) -> list[str]:
    return [] if deteriorations == [NORMAL] else deteriorations


def _unique_export_name(filename: str, image_id: int, used_names: set[str]) -> str:
    # 1プロジェクトに複数ストレージディレクトリを登録できるため、別ディレクトリの
    # 同名ファイルが選択されることがある。衝突時は画像IDを付与して回避する。
    if filename not in used_names:
        used_names.add(filename)
        return filename

    path = Path(filename)
    candidate = f"{path.stem}_{image_id}{path.suffix}"
    used_names.add(candidate)
    return candidate


def export_images_zip(conn, project_id: int, image_ids: list[int]) -> bytes:
    if project_repo.get_project(conn, project_id) is None:
        raise ProjectNotFoundError(project_id)

    valid_ids = image_repo.filter_image_ids_by_project(conn, project_id, image_ids)

    buffer = io.BytesIO()
    used_names: set[str] = set()

    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for image_id in valid_ids:
            image = image_repo.get_image(conn, image_id)
            if image is None:
                continue

            storage_path = storage_path_repo.get_storage_path(conn, image["storage_path_id"])
            if storage_path is None:
                continue

            file_path = Path(storage_path["path"]) / image["relative_path"]
            if not file_path.is_file():
                continue

            export_name = _unique_export_name(image["filename"], image["id"], used_names)
            zf.write(file_path, f"images/{export_name}")

            boxes = box_service.list_boxes(conn, image_id)
            annotation = {
                "image": {
                    "filename": export_name,
                    "width": image["width"],
                    "height": image["height"],
                    "gps": {"lat": "", "lon": ""},
                    "timestamp": "",
                },
                "annotations": [
                    {
                        "bbox": [round(box["x"]), round(box["y"]), round(box["w"]), round(box["h"])],
                        "attributes": {
                            "block_type": box["block_type"],
                            "deteriorations": _export_deteriorations(box["deteriorations"]),
                        },
                    }
                    for box in boxes
                ],
            }
            stem = Path(export_name).stem
            zf.writestr(f"annotations/{stem}.json", json.dumps(annotation, ensure_ascii=False, indent=2))

    return buffer.getvalue()
