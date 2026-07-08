"""検出ロジックのダミー実装（Git管理下）。

実際の検出ロジック（`detection.py`）とモデルファイル（`models/*.pt`）はGit管理外。
このファイルを `detection.py` としてコピーし、`detect_boxes()` を実装すること。

モデルファイルの配置・選択は環境変数で上書きできる:
    TAPAT_MODEL_DIR: モデルファイルを置くディレクトリ（既定: このファイルと同じ階層の models/）
    TAPAT_MODEL_FILES: カンマ区切りのモデルファイル名リスト
"""

import numpy as np


def detect_boxes(image_bgr: np.ndarray) -> list[tuple[float, float, float, float]]:
    """1枚の画像（OpenCV BGR配列）から点字ブロックのBBoxを検出する。

    (x, y, w, h)（ピクセル・左上原点）のリストを返す。
    """
    raise NotImplementedError("detection.py に実際の検出ロジックを実装してください")
