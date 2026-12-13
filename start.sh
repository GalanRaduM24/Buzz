#!/usr/bin/env bash
# Starts the HitLab Creator Studio demo locally.
# Usage: ./start.sh [port]   (default port 5173)
set -euo pipefail
cd "$(dirname "$0")"

PORT="${1:-5173}"
URL="http://localhost:${PORT}/"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install Node 22.13+ from https://nodejs.org and run again." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
NODE_MINOR="$(node -p 'process.versions.node.split(".")[1]')"
if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 13 ]; }; then
  echo "Node $(node -v) is too old; Buzz needs Node 22.13+ for Vite 7 and node:sqlite." >&2
  exit 1
fi

# Install dependencies when missing or when package-lock.json is newer.
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules ]; then
  echo "Installing dependencies..."
  npm ci
  touch node_modules
fi

# Open the browser once the server answers (macOS / Linux).
(
  for _ in $(seq 1 60); do
    if curl -s -o /dev/null "$URL"; then
      if [ "${BROWSER:-}" = "none" ]; then exit 0
      elif command -v open >/dev/null 2>&1; then open "$URL"
      elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1
      fi
      exit 0
    fi
    sleep 0.5
  done
) &

# The HitLab server (reads .env: AI_PROVIDER + API key) answers /api/*.
node --env-file-if-exists=.env server/index.mjs &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null' EXIT INT TERM

echo "Starting HitLab on ${URL}  (Ctrl+C to stop)"
echo "Click 'Explore Artist demo' to open Antonia."
npx vite --host 0.0.0.0 --port "$PORT" --strictPort
