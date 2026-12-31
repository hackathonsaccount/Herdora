#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 24 and open this launcher again."
  exit 1
fi
node pilot.mjs
