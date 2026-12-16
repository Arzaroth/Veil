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
    if [[ -n ${FAILURE:-} ]]; then echo "$FAILURE"; fi
    printf '%s\n' "$#" >>calls
fi
exit 1
STUB
for failure in '[syntax]' 'Failed to open file' 'Cannot read file Test.qml' 'Test.qml: Permission denied'; do
    if FAILURE="$failure" QMLLINT="$tmp/qmllint" "$lint" 2>error; then exit 1; fi
    grep -Fq "$failure" error
done
cp omarchy/Test.qml omarchy/Other.qml
: >calls
QMLLINT="$tmp/qmllint" "$lint"
[[ $(cat calls) == $'1\n1' ]]
rm omarchy/Other.qml
"$lint"
echo 'Item { property int x: }' >omarchy/Test.qml
if "$lint" 2>error; then exit 1; fi
grep -Fq 'Test.qml' error
grep -Fq '[syntax]' error
