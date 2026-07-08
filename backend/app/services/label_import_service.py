import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from app.core.errors import LabelsDirectoryNotFoundError, StoragePathNotFoundError
from app.core.labels import BLOCK_TYPES, DETERIORATIONS, NORMAL, normalize_deteriorations
from app.repositories import box_repo, image_repo, storage_path_repo

# YOLOのクラス番号はアルファベット順（Label Studio準拠）で割り当てられており，
# labels.py のタプルは既にアルファベット順なのでインデックス＝クラス番号として扱う。


def _clamp_rect(x: float, y: float, w: float, h: float, img_w: float, img_h: float) -> tuple[float, float, float, float]:
    # 画像範囲との交差（intersection）としてクランプする（フロントの clampRectToBounds と同じ規則）。
    left = min(max(x, 0.0), img_w)
    top = min(max(y, 0.0), img_h)
    right = min(max(x + w, 0.0), img_w)
    bottom = min(max(y + h, 0.0), img_h)
    return left, top, right - left, bottom - top


def _parse_yolo_line(line: str, class_count: int) -> tuple[int, float, float, float, float] | None:
    """1行をパースして (class, cx, cy, w, h) を返す。不正な行は None。"""
    tokens = line.split()
    if len(tokens) != 5:
        return None
    try:
        cls = int(tokens[0])
        cx, cy, w, h = (float(t) for t in tokens[1:])
    except ValueError:
        return None
    if not 0 <= cls < class_count:
        return None
    if w <= 0 or h <= 0:
        return None
    return cls, cx, cy, w, h


def import_labels(conn: sqlite3.Connection, storage_path_id: int, label_kind: str) -> dict:
    storage_path = storage_path_repo.get_storage_path(conn, storage_path_id)
    if storage_path is None:
        raise StoragePathNotFoundError(storage_path_id)

    labels_dir = Path(storage_path["path"]) / "labels"
    if not labels_dir.is_dir():
        raise LabelsDirectoryNotFoundError(str(labels_dir))

    class_names = BLOCK_TYPES if label_kind == "block_type" else DETERIORATIONS

    now = datetime.now(timezone.utc).isoformat()
    imported_images = 0
    created_boxes = 0
    skipped_existing = 0
    missing_labels = 0
    invalid_lines = 0

    for image in image_repo.list_images_by_storage_path(conn, storage_path_id):
        if box_repo.list_boxes_by_image(conn, image["id"]):
            skipped_existing += 1
            continue

        label_file = labels_dir / (Path(image["filename"]).stem + ".txt")
        if not label_file.is_file():
            missing_labels += 1
            continue

        img_w = image["width"] or 0
        img_h = image["height"] or 0
        image_created = 0

        for line in label_file.read_text().splitlines():
            if not line.strip():
                continue
            parsed = _parse_yolo_line(line, len(class_names))
            if parsed is None:
                invalid_lines += 1
                continue
            cls, cx, cy, w, h = parsed

            x, y, box_w, box_h = _clamp_rect(
                (cx - w / 2) * img_w, (cy - h / 2) * img_h, w * img_w, h * img_h, img_w, img_h
            )
            if box_w <= 0 or box_h <= 0:
                invalid_lines += 1
                continue

            if label_kind == "block_type":
                block_type = class_names[cls]
                deteriorations = [NORMAL]
            else:
                # 劣化ラベル読み込み時の種別は guiding 固定（後から人手で修正する運用）。
                block_type = "guiding"
                deteriorations = [class_names[cls]]

            box_id = box_repo.insert_box(conn, image["id"], x, y, box_w, box_h, block_type, now)
            box_repo.set_deteriorations(conn, box_id, normalize_deteriorations(deteriorations))
            image_created += 1

        if image_created > 0:
            imported_images += 1
            created_boxes += image_created
            # 自動アノテーション済みの画像は「作業中」として扱う。
            image_repo.update_image_status(conn, image["id"], "in_progress", now)

    conn.commit()
    return {
        "imported_images": imported_images,
        "created_boxes": created_boxes,
        "skipped_existing": skipped_existing,
        "missing_labels": missing_labels,
        "invalid_lines": invalid_lines,
    }
