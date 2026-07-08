BLOCK_TYPES = ("guiding", "warning")

DETERIORATIONS = ("cracked", "dirty", "faded", "melting", "normal", "worn-out")

NORMAL = "normal"


def normalize_deteriorations(labels: list[str]) -> list[str]:
    if not labels or NORMAL in labels:
        return [NORMAL]
    return sorted(set(labels))
