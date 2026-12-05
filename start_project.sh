#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
PYTHON_BIN="${PYTHON_BIN:-python3}"
"$PYTHON_BIN" -c 'import sys; assert sys.version_info >= (3, 12), "Python 3.12+ is required"'

if [[ ! -x backend/.venv/bin/python ]]; then
  "$PYTHON_BIN" -m venv backend/.venv
fi
source backend/.venv/bin/activate
python -m pip install --upgrade pip
pip install -r backend/requirements.txt

if [[ ! -f backend/.env ]]; then cp backend/.env.example backend/.env; fi
if [[ ! -f frontend/.env ]]; then cp frontend/.env.example frontend/.env; fi

python backend/manage.py migrate
if [[ ! -d frontend/node_modules ]]; then
  (cd frontend && npm install)
fi

(cd backend && source .venv/bin/activate && python manage.py runserver) &
API_PID=$!
(cd frontend && npm run dev) &
WEB_PID=$!
trap 'kill "$API_PID" "$WEB_PID" 2>/dev/null || true' EXIT
wait
