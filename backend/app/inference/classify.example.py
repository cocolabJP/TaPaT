"""種別分類ロジックのダミー実装（Git管理下）。

このファイルを `classify.py` としてコピーし、`classify_block_types()` を実装すること。

分類結果のクラス番号はアルファベット順（0=guiding, 1=warning）。

モデルファイルの配置・選択は環境変数で上書きできる:
    TAPAT_MODEL_DIR: モデルファイルを置くディレクトリ（既定: このファイルと同じ階層の models/）
    TAPAT_CLASSIFIER_FILE: 分類モデルのファイル名
"""

from PIL import Image


def classify_block_types(image: Image.Image, boxes: list[tuple[float, float, float, float]]) -> list[int]:
    """画像とBBox（x1, y1, x2, y2ピクセル）のリストから、各BBoxの種別クラス番号を分類する。

    クラス番号はアルファベット順（0=guiding, 1=warning）。
    """
    raise NotImplementedError("classify.py に実際の分類ロジックを実装してください")
