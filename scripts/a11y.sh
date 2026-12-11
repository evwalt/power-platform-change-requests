#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.dotnet:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/.local/playwright}"

mkdir -p .local
work=$(mktemp -d .local/a11y.XXXXXX)
trap 'rm -rf "$work"' EXIT
dotnet run --project src/Tracker -c Release --artifacts-path "$work/build" \
  -p:NuGetAudit=false -p:RestoreLockedMode=true -p:UseSharedCompilation=false -- render "$work/site"
node scripts/audit-accessibility.mjs "$work/site"
node scripts/a11y.mjs "$work/site"
