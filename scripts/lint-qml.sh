#!/usr/bin/env bash
set -euo pipefail
shopt -s globstar nullglob
files=(omarchy/**/*.qml)
if (( ${#files[@]} == 0 )); then
    echo 'No QML files found under omarchy/. Run from the repository root.' >&2
    exit 1
fi
lint=${QMLLINT:-/usr/lib/qt6/bin/qmllint}
if [[ -z ${QMLLINT:-} && ! -x $lint ]]; then lint=qmllint; fi
exec python3 "$(dirname "$0")/qml_diagnostics.py" "$lint" "${files[@]}"
