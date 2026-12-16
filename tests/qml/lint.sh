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
#!/usr/bin/env bash
if [[ $1 == */Invalid.qml ]]; then
    echo '[syntax]'
else
    echo 'Warning: module unavailable [import]'
    echo 'Failed to open file'
fi
exit 1
STUB
if QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
grep -Fq 'Failed to open file' error
"$lint"
echo 'Item { property int x: }' >omarchy/Test.qml
if "$lint" 2>error; then exit 1; fi
grep -Fq 'Test.qml' error
grep -Fq '[syntax]' error
