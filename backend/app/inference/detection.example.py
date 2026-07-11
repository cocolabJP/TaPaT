import os
from pathlib import Path

import numpy as np


def detect_boxes(image_bgr: np.ndarray) -> list[tuple[float, float, float, float]]:
    """Detect bounding boxes of Braille blocks in the input image.

    Args:
        image_bgr (np.ndarray): Input image in BGR format.

    Returns:
        list[tuple[float, float, float, float]]: List of bounding boxes in (x, y, w, h) format.
    """
    MODEL_DIR = Path(Path(__file__).resolve().parent / "models")
    DETECTOR_FILE = os.environ.get("TAPAT_DETECTOR_FILE")
    raise NotImplementedError("Implement the actual detection logic in detection.py")
