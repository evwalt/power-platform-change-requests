#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.dotnet:$PATH"

python3 scripts/emit_canvas.py --check
dotnet run --project src/Tracker -c Release -p:NuGetAudit=false -p:RestoreLockedMode=true -- verify
dotnet src/Tracker/bin/Release/net10.0/Tracker.dll render .local/site
if [[ ! -d node_modules ]]; then
  npm ci --cache .local/npm-cache
fi
npm run audit:accessibility
