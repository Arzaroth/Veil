#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
lint=$PWD/scripts/lint-qml.sh
if [[ ${QMLLINT:-} == */* && $QMLLINT != /* ]]; then export QMLLINT="$PWD/$QMLLINT"; fi
cd "$tmp"
if "$lint" 2>error; then exit 1; fi
grep -Fq 'No QML files found under omarchy/' error
mkdir omarchy
echo 'Item {}' >omarchy/Test.qml
cat >qmllint <<'STUB'
#!/usr/bin/env bash
echo 'Expected token' >&2
exit 1
STUB
chmod +x qmllint
if QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
grep -Fq 'must report [syntax]' error
cat >qmllint <<'STUB'
#!/usr/bin/env python3
import json
import os
from pathlib import Path
import sys

assert sys.argv[1:3] == ["--json", "-"] and len(sys.argv) == 4
path = Path(sys.argv[3])
case = os.getenv("CASE")
if path.name == "Invalid.qml":
    items = [{"id": "syntax", "message": "Expected token", "type": "warning"}]
else:
    with open("calls", "a") as out:
        print(1, file=out)
    items = [{"id": "import", "type": "warning", "message": "Failed to load module Quickshell"}]
    if case == "syntax":
        items.append({"id": "syntax", "line": 2, "column": 1, "type": "warning", "message": "Expected token"})
    if case == "fatal":
        items.append({"type": "fatal", "message": "parser initialization failed"})
    if case == "file":
        items.append({"id": "import", "type": "warning", "message": "Failed to load file Test.qml"})
    if case == "nested":
        items[0]["message"] += ": Cannot read file qmldir"
    if case in ("empty", "unsuccessful"):
        items = []
    if case == "before":
        print("qmllint: Fatal: parser initialization failed", file=sys.stderr)
reported = path.with_name("Wrong.qml") if case == "wrong" and path.name != "Invalid.qml" else path
entry = {"filename": str(reported.resolve()), "warnings": items, "success": not items and case != "unsuccessful"}
print(json.dumps({"files": [entry]}), flush=True)
if case == "after" and path.name != "Invalid.qml":
    print("qmllint: Fatal: parser initialization failed", file=sys.stderr)
if path.name == "Invalid.qml":
    sys.exit(int(os.getenv("PROBE_STATUS", "255")))
sys.exit(int(os.getenv("STATUS", "1")))
STUB
for code in 0 1; do
    PROBE_STATUS=$code STATUS=$code QMLLINT="$tmp/qmllint" "$lint"
    for failure in before after file nested fatal syntax; do
        if CASE=$failure STATUS=$code QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
        grep -Fq 'Test.qml' error
        case "$failure" in
            before|after|fatal) grep -Fq 'parser initialization failed' error ;;
            nested) grep -Fq 'Cannot read file qmldir' error ;;
            file) grep -Fq 'Failed to load file' error ;;
            syntax) grep -Fq 'Test.qml:2:1: Expected token [syntax]' error ;;
        esac
    done
done
if PROBE_STATUS=137 STATUS=0 QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
grep -Fq 'probe exited 137' error
CASE=empty STATUS=0 QMLLINT="$tmp/qmllint" "$lint"
for failure in unsuccessful wrong; do
    if CASE=$failure STATUS=0 QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
    grep -Fq 'Test.qml' error
done
if CASE=empty QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
if STATUS=137 QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
ln -s missing omarchy/Missing.qml
if QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
grep -Fq 'Cannot read QML file omarchy/Missing.qml' error
rm omarchy/Missing.qml
cp omarchy/Test.qml omarchy/Other.qml
: >calls
QMLLINT="$tmp/qmllint" "$lint"
[[ $(cat calls) == $'1\n1' ]]
rm omarchy/Other.qml
printf '%s\n' 'import Quickshell' 'Item {' '    error: model.error // [syntax]' '}' >omarchy/Test.qml
"$lint"
echo 'Item { property int x: }' >omarchy/Test.qml
if "$lint" 2>error; then exit 1; fi
grep -Fq 'Test.qml' error
grep -Fq '[syntax]' error
