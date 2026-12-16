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
probe=$(mktemp -d)
trap 'rm -rf "$probe"' EXIT
printf 'Item { property int x: }\n' >"$probe/Invalid.qml"
diagnostic=$("$lint" "$probe/Invalid.qml" 2>&1) || true
if ! grep -Fq '[syntax]' <<<"$diagnostic"; then
    printf '%s must report [syntax] for invalid QML. Select a compatible Qt 6 qmllint with QMLLINT.\n' "$lint" >&2
    exit 1
fi
status=0
out=$("$lint" "${files[@]}" 2>&1) || status=$?
if (( status >= 126 )) || grep -Eq '\[syntax\]|^Error:|^Failed to open' <<<"$out" ||
    { (( status != 0 )) && ! grep -Eq '^Warning: .*\[[a-zA-Z0-9_-]+\]$' <<<"$out"; }; then
    printf '%s\n' "$out" >&2
    exit 1
fi
