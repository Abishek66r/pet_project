#!/bin/bash
cd "$(dirname "$0")"
if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js is required. Install it or run the packaged Desk Pet app."
  exit 1
fi
npm start
