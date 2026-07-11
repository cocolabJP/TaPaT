#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  source "$ROOT_DIR/.env"
  set +a
fi

cleanup() {
  echo ""
  echo "Stopping backend and frontend..."
  # uvicorn --reload spawns a nested reloader + worker process, and vite is
  # backgrounded too, so match on command line rather than tracking a single
  # PID (which would miss the reload children).
  pkill -f "uvicorn app.main:app" 2>/dev/null
  pkill -f "frontend/node_modules/.*vite" 2>/dev/null
  exit 0
}
trap cleanup INT TERM

echo "Starting backend (uvicorn) on http://127.0.0.1:8000 ..."
(cd "$ROOT_DIR/backend" && uv run uvicorn app.main:app --reload --port 8000) &

echo "Starting frontend (vite) on http://localhost:5173 ..."
(cd "$ROOT_DIR/frontend" && pnpm dev) &

wait
