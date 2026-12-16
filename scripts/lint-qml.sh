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
for file in "${files[@]}"; do
    if [[ ! -f $file || ! -r $file ]]; then
        printf 'Cannot read QML file %s\n' "$file" >&2
        exit 1
    fi
    status=0
    out=$("$lint" "$file" 2>&1) || status=$?
    if ! awk -v status="$status" '
        {
            sub(/^[[:space:]]+/, "")
            tool = sub(/^qmllint6?:[[:space:]]*/, "")
            located = sub(/^[^:]*[.]qml:([0-9]+:)*[[:space:]]*/, "")
            line = tolower($0)
            if (tool && line !~ /^warning:/) exit 1
            if (line ~ /^(fatal( error)?|error):|^[[:space:]]*\[syntax\][[:space:]]*$/) exit 1
            if (located || line ~ /^(warning:|failed to |cannot |could not |unable to |unknown option|permission denied|no such file or directory)/) {
                if (line ~ /\[syntax\]|no such file or directory|permission denied|unknown option/) exit 1
                if (line ~ /^warning: ([^:]+[.]qml:([0-9]+:)*[[:space:]]*)?failed to load module [^ ]+.*\[import\]$/)
                    sub(/failed to load module /, "", line)
                if (line ~ /(failed to|cannot|could not|unable to) (open|read|load|access) /) exit 1
                if (line ~ /^warning: .*\[[a-z0-9_-]+\]$/) warning = 1
                else if (status) exit 1
            }
        }
        END { if (status && (status != 1 || !warning)) exit 1 }
    ' <<<"$out"; then
        printf '%s (exit %s)\n%s\n' "$file" "$status" "$out" >&2
        exit 1
    fi
done
