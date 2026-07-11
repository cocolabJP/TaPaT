import os
from pathlib import Path

from PIL import Image


def classify_block_types(image: Image.Image, boxes: list[tuple[float, float, float, float]]) -> list[int]:
    """Classify the types of Braille blocks in the input image based on the provided bounding boxes.

    The class numbers are in alphabetical order (0=guiding, 1=warning).
    """
    MODEL_DIR = Path(Path(__file__).resolve().parent / "models")
    CLASSIFIER_FILE = os.environ.get("TAPAT_CLASSIFIER_FILE")
    raise NotImplementedError("Implement the actual classification logic in classify.py")
