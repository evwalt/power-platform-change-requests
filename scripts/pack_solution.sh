#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.dotnet:$PATH"

pac_version=2.16.1
pac_directory="$HOME/.local/share/pac/.store/microsoft.powerapps.cli.tool/$pac_version/microsoft.powerapps.cli.tool/$pac_version/tools/net10.0/any"
if [[ ! -f "$pac_directory/SolutionPackagerLib.dll" ]]; then
  printf 'Install PAC locally with: dotnet tool install --tool-path ~/.local/share/pac Microsoft.PowerApps.CLI.Tool --version %s\n' "$pac_version" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
archive=PowerPlatformChangeRequestTracker_unmanaged.zip
python3 scripts/emit_solution.py "$work/source"
dotnet build scripts/SolutionPacker -c Release -p:PacDirectory="$pac_directory"
runner=scripts/SolutionPacker/bin/Release/net10.0/SolutionPacker.dll
dotnet "$runner" "$pac_directory" pack "$work/source" "$work/$archive"
dotnet "$runner" "$pac_directory" extract "$work/extracted" "$work/$archive"
python3 scripts/verify_solution.py "$work/$archive" "$work/extracted"
mkdir -p dist
cp "$work/$archive" "dist/$archive"
printf 'Solution archive: dist/%s\n' "$archive"
