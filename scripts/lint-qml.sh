#!/usr/bin/env bash
set -euo pipefail
shopt -s globstar nullglob
files=(omarchy/**/*.qml)
(( ${#files[@]} ))
lint=/usr/lib/qt6/bin/qmllint
if [[ ! -x "$lint" ]]; then lint=$(command -v qmllint); fi
"$lint" --version
status=0
out=$("$lint" "${files[@]}" 2>&1) || status=$?
if (( status >= 126 )) || grep -q '\[syntax\]' <<<"$out"; then
    printf '%s\n' "$out" >&2
    exit 1
fi
