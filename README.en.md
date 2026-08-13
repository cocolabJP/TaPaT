[日本語](README.md) | English

# TaPaT

A locally-run BBox annotation tool for efficiently annotating Braille blocks.

## Setup

### Prerequisites

- Python 3.12 ([backend/.python-version](backend/.python-version)), [uv](https://docs.astral.sh/uv/)
- Node.js, [pnpm](https://pnpm.io/)

### Install dependencies

```sh
cd backend && uv sync
cd ../frontend && pnpm install
```

### Placing inference models (only if you use auto annotation)

`backend/app/inference/detection.py` and `classify.py` are where you implement the logic that runs your own trained models; they are excluded from Git (see `.gitignore`). Copy the templates in the same directory, `detection.example.py` and `classify.example.py`, and implement the detection/classification logic. Place your trained model weight files under `backend/app/inference/models/`, and specify the file names via the `TAPAT_DETECTOR_FILE` / `TAPAT_CLASSIFIER_FILE` environment variables (see `.env` below).

### Environment variables (`.env`)

Copy [.env.example](.env.example) at the project root to `.env` and set values as needed.

```sh
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `TAPAT_LOCALE` | UI language (`ja` / `en`) | `ja` |
| `TAPAT_DETECTOR_FILE` | Detection model file name (under `models/`) | none |
| `TAPAT_CLASSIFIER_FILE` | Classification model file name (under `models/`) | none |

`.env` is loaded by `dev.sh` at startup. If you don't create one, each variable falls back to its default.

## Starting the tool

```sh
./dev.sh
```

Starts the frontend (http://localhost:5173 ) and the backend (http://127.0.0.1:8000 ) together. Press `Ctrl+C` to stop both.

## Usage

1. From the home screen (http://localhost:5173 ), create a project via "New project".
2. Register the absolute path of an image folder to the project. The registered folder must contain an `images/` subdirectory; the images directly inside it (`.jpg` / `.jpeg` / `.png`) are imported as annotation targets.
3. From the project screen, select an image and, on the annotation screen, draw BBoxes and assign type (guiding/warning) and deterioration labels (the shortcut list is available from the bottom right of the annotation screen).
4. As needed, run auto annotation (BBox detection/type classification via the inference model) or import YOLO-format labels from the project settings screen or the project screen.
5. Annotation results can be exported in [TaPaD format](https://doi.org/10.5281/zenodo.21307201) from the project screen.

## Tests

```sh
cd backend && uv run pytest -q
cd frontend && pnpm test -- --run && pnpm exec tsc -b
```

## License

This tool is licensed under the MIT License.

## Citations

If you would like to cite TaPaT, you can add the following information to your references section:

```text
@misc{bib:TaPaT,
  title={{TaPaT}: Tactile Paving Annotation Tool},
  author={Yuto Matsuda},
  url={https://github.com/cocolabJP/TaPaT},
  note={version 1.0.0},
  year={2026}
}
```
