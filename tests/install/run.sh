#!/usr/bin/env bash
# Runs scripts/install.sh against fake omarchy commands that log what they
# were asked, in a throwaway HOME.
set -uo pipefail

here="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
install="$here/../../scripts/install.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/bin" "$work/home"
log="$work/calls"
cat >"$work/bin/omarchy-plugin-list" <<FAKE
#!/usr/bin/env bash
if [[ -n "\${VEIL_PLUGIN_STATE:-}" ]]; then echo "\$VEIL_PLUGIN_STATE"; exit 0; fi
[[ -f "$work/home/.config/omarchy/plugins/arzaroth.veil/manifest.json" && -z "\${VEIL_NEVER_KNOWN:-}" ]] && echo '[{"id": "arzaroth.veil", "clonedFrom": "omarchy.lock", "enabled": false}]' || echo '[]'
FAKE
chmod +x "$work/bin/omarchy-plugin-list"
for tool in omarchy-shell omarchy-plugin-validate omarchy-plugin-enable omarchy-plugin-disable omarchy-restart-shell; do
  cat >"$work/bin/$tool" <<FAKE
#!/usr/bin/env bash
echo "$tool \$*" >>"$log"
[[ "$tool \$*" == "\${VEIL_FAIL_CALL:-}" || "$tool \$*" == "\${VEIL_SECOND_FAIL_CALL:-}" ]] && exit 1
if [[ -n "\${VEIL_TRACK_RESTORE:-}" ]]; then
  config="$work/home/.config/omarchy/shell.json"
  case "$tool \$*" in
    "omarchy-plugin-enable omarchy.lock")
      echo '{}' >"\$config" ;;
    "omarchy-plugin-enable arzaroth.veil")
      jq 'if (.disabledPlugins // [] | index("omarchy.lock")) == null then .cloneSourceRestores = ["arzaroth.veil"] else . end | .disabledPlugins = ["omarchy.lock"]' "\$config" >"\$config.tmp" && mv "\$config.tmp" "\$config" ;;
    "omarchy-plugin-disable arzaroth.veil")
      if jq -e '.cloneSourceRestores == ["arzaroth.veil"]' "\$config" >/dev/null; then echo '{}' >"\$config"; fi ;;
  esac
fi
exit 0
FAKE
  chmod +x "$work/bin/$tool"
done

export PATH="$work/bin:$PATH" HOME="$work/home"
plugin="$work/home/.config/omarchy/plugins/arzaroth.veil"
failures=0
check() {
  if [[ $2 == "$3" ]]; then return; fi
  failures=$((failures + 1))
  printf 'FAIL %s:\n  expected [%s]\n  got      [%s]\n' "$1" "$3" "$2" >&2
}
calls() { grep -v rescanPlugins "$log" | tr '\n' ';'; }

"$install" >/dev/null
check "install exits cleanly" "$?" "0"
check "the plugin is copied" "$([[ -f $plugin/manifest.json && -x $plugin/bin/snapshot ]] && echo yes)" "yes"
link="$HOME/.local/bin/veil"
check "the veil command is linked" "$(readlink "$link")" "$plugin/bin/veil"
check "and reports the installed version" "$("$link" --version)" "veil $(jq -r .version "$repo/package.json")"
check "validate, enable Veil, then disable the stock lock, then restart" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;omarchy-restart-shell ;"

: >"$log"
VEIL_FAIL_CALL="omarchy-plugin-disable omarchy.lock" "$install" >/dev/null 2>&1
check "a stock lock that will not disable fails the install" "$?" "1"
check "and the stock lock is restored before disabling Veil" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;omarchy-plugin-enable omarchy.lock;omarchy-plugin-disable arzaroth.veil;"

: >"$log"
VEIL_FAIL_CALL="omarchy-plugin-disable omarchy.lock" VEIL_SECOND_FAIL_CALL="omarchy-plugin-enable omarchy.lock" "$install" >/dev/null 2>&1
check "a failed restore is reported" "$?" "1"
check "a failed restore leaves the clone enabled" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;omarchy-plugin-enable omarchy.lock;"

: >"$log"
"$install" --uninstall --no-restart >/dev/null 2>&1
check "uninstall exits cleanly" "$?" "0"
check "uninstall enables the stock lock before removing Veil" "$(calls)" \
  "omarchy-plugin-enable omarchy.lock;omarchy-plugin-disable arzaroth.veil;"
check "the plugin folder is gone" "$([[ -e $plugin ]] && echo present || echo gone)" "gone"
check "and so is the veil command" "$([[ -L $link ]] && echo present || echo gone)" "gone"

echo other >"$link"
"$install" --no-restart >/dev/null 2>&1
check "a veil command that is not ours does not fail the install" "$?" "0"
check "and is left alone" "$(cat "$link")" "other"
"$install" --uninstall --no-restart >/dev/null 2>&1
check "uninstall leaves it alone too" "$(cat "$link")" "other"
rm "$link"

"$install" --bogus >/dev/null 2>&1
check "an unknown option is refused" "$?" "1"

"$install" --help >/dev/null
check "help exits cleanly" "$?" "0"

rm -rf "$plugin"
: >"$log"
VEIL_NEVER_KNOWN=1 VEIL_RESCAN_TRIES=2 "$install" >/dev/null 2>&1
check "a plugin the shell never picks up fails the install" "$?" "1"
check "and nothing is enabled or disabled" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;"

: >"$log"
VEIL_PLUGIN_STATE='[{"id":"arzaroth.veil","enabled":true,"clonedFrom":""}]' VEIL_RESCAN_TRIES=1 "$install" >/dev/null 2>&1
check "a stale pre-clone registration is refused" "$?" "1"
check "the old lock stays enabled until the registry refreshes" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;"

: >"$log"
legacy='[{"id":"arzaroth.veil","enabled":true,"clonedFrom":"omarchy.lock"},{"id":"omarchy.lock","enabled":false}]'
config="$HOME/.config/omarchy/shell.json"
echo '{"disabledPlugins":["omarchy.lock"]}' >"$config"
export VEIL_TRACK_RESTORE=1
VEIL_PLUGIN_STATE="$legacy" "$install" --no-restart >/dev/null
check "upgrade succeeds" "$?" "0"
check "upgrade enables the source before the clone so native disable can restore it" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;omarchy-plugin-enable omarchy.lock;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;"

: >"$log"
check "the registry recorded the source" "$(jq -r '.cloneSourceRestores[0]' "$config")" "arzaroth.veil"
VEIL_PLUGIN_STATE="$legacy" "$install" --no-restart >/dev/null
check "repeat upgrade succeeds" "$?" "0"
check "repeat upgrade keeps an existing restore record" "$(calls)" \
  "omarchy-plugin-validate $repo/omarchy/arzaroth.veil;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;"

check "Veil still owns the lock before native disable" \
  "$(jq -r '.disabledPlugins == ["omarchy.lock"] and .cloneSourceRestores == ["arzaroth.veil"]' "$config")" "true"
omarchy-plugin-disable arzaroth.veil
check "native disable succeeds" "$?" "0"
check "native disable restores the stock lock and clears the restore record" \
  "$(jq -r '(.disabledPlugins // []) == [] and (.cloneSourceRestores // []) == []' "$config")" "true"
unset VEIL_TRACK_RESTORE

version="$(jq -r .version "$repo/package.json")"
srv="$work/srv"
mkdir -p "$srv/api/releases" "$srv/download/v$version"
SOURCE_DATE_EPOCH=1700000000 "$repo/scripts/package.sh" "$srv/download/v$version" >/dev/null
printf '{"tag_name": "v%s"}\n' "$version" >"$srv/api/releases/latest"
export VEIL_API_URL="file://$srv/api" VEIL_DOWNLOAD_URL="file://$srv/download"
mkdir -p "$work/tmp"
export TMPDIR="$work/tmp"
extracted="omarchy-plugin-validate $work/tmp/.*/veil-$version/omarchy/arzaroth.veil;omarchy-plugin-enable arzaroth.veil;omarchy-plugin-disable omarchy.lock;"

rm -rf "$plugin"
: >"$log"
(cd "$work" && bash -s -- --no-restart <"$repo/scripts/install.sh") >/dev/null 2>&1
check "piped into bash with no checkout, it installs the latest release" "$?" "0"
check "from the extracted release" "$(calls | grep -cE "^$extracted\$")" "1"
check "the plugin is in place" "$([[ -f $plugin/Model.mjs ]] && echo yes)" "yes"
check "and the download is cleaned up" "$(find "$work/tmp" -mindepth 1 | wc -l)" "0"

rm -rf "$plugin"
: >"$log"
"$install" --version "$version" --no-restart >/dev/null 2>&1
check "--version installs that release even from a checkout" "$(calls | grep -cE "^$extracted\$")" "1"

check "--check-update reports the current release" "$("$link" --check-update)" \
  "{\"current\":\"$version\",\"latest\":\"$version\",\"available\":false}"
: >"$log"
"$link" --update >/dev/null 2>&1
check "--update with nothing newer succeeds" "$?" "0"
check "and touches nothing" "$(cat "$log")" ""

set_installed() { jq --arg v "$1" '.version = $v' "$plugin/manifest.json" >"$work/manifest" && cp "$work/manifest" "$plugin/manifest.json"; }
set_installed 99.0.0
"$link" --update >/dev/null 2>&1
check "--update never downgrades" "$("$link" --version)$(cat "$log")" "veil 99.0.0"

set_installed 0.0.9
check "--check-update sees a newer release" "$("$link" --check-update | jq .available)" "true"
"$link" --update >/dev/null 2>&1
check "--update succeeds" "$?" "0"
check "--update installs the release and restarts the shell" "$(calls | grep -cE "^${extracted}omarchy-restart-shell ;\$")" "1"
check "the new version is in place" "$("$link" --version)" "veil $version"
check "and can update again" "$([[ -f $plugin/bin/install.sh ]] && echo yes)" "yes"

set_installed 0.0.9
VEIL_FAIL_CALL="omarchy-plugin-disable omarchy.lock" "$link" --update >/dev/null 2>&1
check "an update that cannot swap the lock fails" "$?" "1"
: >"$log"
"$link" --update >/dev/null 2>&1
check "running --update again finishes it" "$?:$(calls | grep -cE "^${extracted}omarchy-restart-shell ;\$")" "0:1"
: >"$log"
"$link" --update >/dev/null 2>&1
check "and then there is nothing left to do" "$?:$(cat "$log")" "0:"

VEIL_FAIL_CALL="omarchy-plugin-disable omarchy.lock" "$install" >/dev/null 2>&1
set_installed 99.0.0
: >"$log"
"$link" --update >/dev/null 2>&1
check "an unfinished install newer than the release is reported, not downgraded" "$?:$("$link" --version)$(cat "$log")" "1:veil 99.0.0"

"$link" --bogus >/dev/null 2>&1
check "veil refuses an unknown option" "$?" "2"

rm -rf "$plugin"
: >"$log"
archive="$srv/download/v$version/veil-$version.tar.gz"
cp "$archive" "$work/archive"
printf 'x' >>"$archive"
"$install" --release >/dev/null 2>&1
check "an archive that does not match its checksum is refused" "$?" "1"
check "and nothing is touched" "$(calls)$([[ -e $plugin ]] && echo present)" ""
cp "$work/archive" "$archive"

"$install" --no-restart >/dev/null 2>&1
set_installed 0.0.9
printf 'x' >>"$archive"
: >"$log"
"$link" --update >/dev/null 2>&1
check "--update refuses an archive that does not match its checksum" "$?" "1"
check "and keeps the installed version" "$("$link" --version)$(calls)" "veil 0.0.9"
cp "$work/archive" "$archive"

printf '{"message": "Not Found"}\n' >"$srv/api/releases/latest"
"$install" --release >/dev/null 2>&1
check "no release to install is an error" "$?" "1"
"$link" --check-update >/dev/null 2>&1
check "--check-update without a release is an error" "$?" "1"
"$link" --update >/dev/null 2>&1
check "--update without a release is an error" "$?" "1"

"$install" --version 9.9.9 >/dev/null 2>&1
check "a release that does not exist is an error" "$?" "1"

"$install" --version >/dev/null 2>&1
check "--version without a value is refused" "$?" "1"

rm "$work/bin/omarchy-plugin-enable"
"$install" >/dev/null 2>&1
check "missing Omarchy tooling is refused" "$?" "1"

if [[ $failures -gt 0 ]]; then
  echo "install: $failures check(s) failed" >&2
  exit 1
fi
echo "install: all checks passed"
