#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.dotnet:$PATH"

dotnet run --project src/Tracker -c Release -p:NuGetAudit=false -p:RestoreLockedMode=true -- render .local/site
exec python3 scripts/serve_report.py .local/site "${STATUS_PORT:-5186}"
