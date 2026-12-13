#!/usr/bin/env bash
# Start the NEXUS backend + frontend server.
# Usage: ./start.sh   or   PORT=9000 ./start.sh
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-8787}"
export PORT
echo "Starting NEXUS at http://127.0.0.1:${PORT}"
exec python server.py
