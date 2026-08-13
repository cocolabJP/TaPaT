日本語 | [English](README.en.md)

# TaPaT

点字ブロックを効率的にアノテーションするための，ローカル動作型BBoxアノテーションツール。

## セットアップ

### 前提環境

- Python 3.12（[backend/.python-version](backend/.python-version)）、[uv](https://docs.astral.sh/uv/)
- Node.js、[pnpm](https://pnpm.io/)

### 依存インストール

```sh
cd backend && uv sync
cd ../frontend && pnpm install
```

### 推論モデルの配置（自動アノテーションを適用する場合）

`backend/app/inference/detection.py`・`classify.py`は各自の学習済みモデルを使うロジックをGit管理外（`.gitignore`対象）で実装する。テンプレートとして同ディレクトリの`detection.example.py`・`classify.example.py`をコピーし，検出・分類ロジックを実装する。学習済みモデルの重みファイルは`backend/app/inference/models/`に配置し，ファイル名は環境変数`TAPAT_DETECTOR_FILE`・`TAPAT_CLASSIFIER_FILE`で指定する（後述の`.env`）。

### 環境変数（`.env`）

プロジェクトルートの[.env.example](.env.example)をコピーして`.env`を作成し，必要に応じて値を設定する。

```sh
cp .env.example .env
```

| 変数 | 内容 | 既定値 |
|---|---|---|
| `TAPAT_LOCALE` | UI言語（`ja` / `en`） | `ja` |
| `TAPAT_DETECTOR_FILE` | 検出モデルのファイル名（`models/`配下） | なし |
| `TAPAT_CLASSIFIER_FILE` | 分類モデルのファイル名（`models/`配下） | なし |

`.env`は起動時に`dev.sh`が読み込む。作成しない場合は各変数とも既定値で動作する。

## ツールの起動

```sh
./dev.sh
```

フロントエンド（http://localhost:5173 ）とバックエンド（http://127.0.0.1:8000 ）を同時に起動する。`Ctrl+C` で両方停止する。

## 使い方

1. ホーム画面（http://localhost:5173 ）で「新規作成」からプロジェクトを作成する。
2. プロジェクトに画像フォルダの絶対パスを登録する。登録するフォルダには`images/`サブディレクトリが必要で，その直下の画像（`.jpg` / `.jpeg` / `.png`）がアノテーション対象として取り込まれる。
3. プロジェクト画面から画像を選び，アノテーション画面でBBoxの作成・種別（線状/点状）・劣化ラベルの付与を行う（ショートカット一覧はアノテーション画面右下から確認できる）。
4. 必要に応じてプロジェクト設定画面・プロジェクト画面から自動アノテーション（推論モデルによるBBox検出/種別分類）やYOLO形式ラベルの読み込みを実行できる。
5. アノテーション結果はプロジェクト画面から[TaPaD形式](https://doi.org/10.5281/zenodo.21307201)でエクスポートできる。

## テスト

```sh
cd backend && uv run pytest -q
cd frontend && pnpm test -- --run && pnpm exec tsc -b
```

## ライセンス

このツールはMITライセンスに基づいて提供されています。

## 引用

このツールを引用する際は、参考文献に以下の情報を追加してください。

```text
@misc{bib:TaPaT,
  title={{TaPaT}: Tactile Paving Annotation Tool},
  author={Yuto Matsuda},
  url={https://github.com/cocolabJP/TaPaT},
  note={version 1.0.0},
  year={2026}
}
```
