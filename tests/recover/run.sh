#!/usr/bin/env bash
# Drives omarchy/arzaroth.veil/bin/recover-lock with fake Omarchy, Hyprland and
# login tools. The launcher and the shell it stops are real processes of its own.
set -uo pipefail

here="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
plugin="$here/../../omarchy/arzaroth.veil/bin"
work="$(mktemp -d)"
launcher=""
cleanup() {
  [[ -n $launcher ]] && kill -KILL "$launcher" "$(cat "$work/shell.pid" 2>/dev/null)" 2>/dev/null
  rm -rf "$work"
}
trap cleanup EXIT

mkdir -p "$work/bin" "$work/run"
chmod 700 "$work/run"
tool() {
  { printf '#!/bin/bash\n'; cat; } >"$work/bin/$1"
  chmod +x "$work/bin/$1"
}

tool quickshell <<'E1'
trap 'echo "shell got TERM" >>"$WORK/calls"' TERM
echo $$ >"$WORK/shell.pid"
while :; do sleep 0.05; done
E1
tool omarchy-launch-shell <<'E1'
shell=""
trap 'echo "launcher got TERM" >>"$WORK/calls"; kill -TERM "$shell" 2>/dev/null; exit 0' TERM
quickshell &
shell=$!
wait "$shell"
echo "shell exited $?" >>"$WORK/calls"
sleep 1
echo "launcher started a shell" >>"$WORK/calls"
E1
tool omarchy-restart-shell <<'E1'
kill -0 "$(cat "$WORK/shell.pid")" 2>/dev/null && echo "restart beside a live shell" >>"$WORK/calls"
echo "restart-shell stamp=$(cat "$XDG_RUNTIME_DIR/arzaroth-veil-restarted") delay=$(cat "$WORK/delay")" >>"$WORK/calls"
n=$(($(cat "$WORK/failures") - 1))
echo "$n" >"$WORK/failures"
((n < 0))
E1
tool omarchy-shell <<'E1'
cat "$WORK/status"
E1
tool omarchy-hyprland-session-locked <<'E1'
exit "$(cat "$WORK/locked")"
E1
tool loginctl <<'E1'
case "$1" in
show-user) echo 2 ;;
show-session) cat "$WORK/active" ;;
esac
E1
tool hyprctl <<'E1'
case "$*" in
*allow_session_lock_restore) cat "$WORK/restore" ;;
*"getoption misc:lockdead_screen_delay") echo "{\"int\":$(cat "$WORK/delay")}" ;;
eval*lockdead_screen_delay*)
  [[ -e $WORK/no-eval ]] && exit 1
  tr -dc 0-9 <<<"$2" >"$WORK/delay"
  echo "delay=$(cat "$WORK/delay")" >>"$WORK/calls"
  ;;
"keyword misc:lockdead_screen_delay"*)
  [[ -e $WORK/no-keyword ]] || echo "$3" >"$WORK/delay"
  ;;
*monitors*) cat "$WORK/monitors" ;;
*) echo "hyprctl $*" >>"$WORK/calls" ;;
esac
E1
tool sleep <<'E1'
[[ $1 == 1 ]] && exec /bin/sleep 0.3
exec /bin/sleep "$1"
E1

export PATH="$work/bin:$PATH" XDG_RUNTIME_DIR="$work/run" WORK="$work"
stamp="$work/run/arzaroth-veil-restarted"
failures=0
check() {
  if [[ $2 == "$3" ]]; then return; fi
  failures=$((failures + 1))
  printf 'FAIL %s: expected [%s], got [%s]\n' "$1" "$3" "$2" >&2
}

setup() {
  [[ -n $launcher ]] && kill -KILL "$launcher" "$(cat "$work/shell.pid")" 2>/dev/null
  wait 2>/dev/null
  rm -f "$stamp" "$work/shell.pid" "$work/calls"
  echo 1000 >"$work/delay"
  : >"$work/calls"
  echo 0 >"$work/failures"
  echo 0 >"$work/locked"
  echo yes >"$work/active"
  echo '{"option":"misc:allow_session_lock_restore","bool":true,"set":true}' >"$work/restore"
  echo '{"requested":true,"secure":true,"presentation":"failed","unpresented":["DP-1"]}' >"$work/status"
  echo '[{"name":"DP-1","disabled":false,"dpmsStatus":true},{"name":"DP-2","disabled":false,"dpmsStatus":true}]' >"$work/monitors"
  "$work/bin/omarchy-launch-shell" 2>/dev/null &
  launcher=$!
  until [[ -s $work/shell.pid ]]; do /bin/sleep 0.02; done
}
alive() { kill -0 "$(cat "$work/shell.pid")" 2>/dev/null && echo yes || echo no; }

setup
out="$("$plugin/recover-lock" restart "$(cat "$work/shell.pid")")"
check "a stalled lock gets a new shell" "$?" "0"
check "the shell is gone" "$(alive)" "no"
/bin/sleep 0.5
check "the shell is killed without a TERM, its launcher stands down, then one restart" \
  "$(grep -v '^shell exited' "$work/calls" | sort)" "$(printf 'delay=0\nlauncher got TERM\nrestart-shell stamp=1000 delay=0')"
check "the windows are kept hidden before anything is killed" "$(head -1 "$work/calls")" "delay=0"
check "it names the screen" "$(grep -c 'no lock on DP-1$' <<<"$out")" "1"
check "the restart is recorded privately" "$(stat -c %a "$stamp")" "600"

"$plugin/snapshot" capture 1 DP-1
check "a restarted shell takes no snapshot" "$([[ -e $work/run/arzaroth-veil ]] && echo yes)" ""
"$plugin/recover-lock" forget
check "an unlock forgets the restart" "$([[ -e $stamp ]] && echo yes)" ""
check "and gives Hyprland its delay back" "$(cat "$work/delay")" "1000"
echo 700 >"$work/delay"
"$plugin/recover-lock" forget
check "an unlock without a restart changes nothing" "$(cat "$work/delay")" "700"

declines() {
  local name="$1" why="$2" stamped="${3:-}" out
  out="$("$plugin/recover-lock" restart "${4:-$(cat "$work/shell.pid")}")"
  check "$name: declined" "$?" "3"
  check "$name: says why" "$out" "lock-recovery: not restarting the shell, $why"
  check "$name: the shell lives" "$(alive)" "yes"
  check "$name: nothing ran" "$(cat "$work/calls")" ""
  check "$name: the stamp" "$([[ -e $stamp ]] && echo yes)" "$stamped"
}

setup
: >"$stamp"
declines "a second restart for one lock" "it was already restarted once for this lock" yes
rm -f "$stamp"
declines "a pid that is not the shell" "process $launcher is not the shell" "" "$launcher"
declines "a pid that is not a number" "process -1 is not the shell" "" "-1"
for code in 1 2; do
  echo "$code" >"$work/locked"
  declines "the session not known to be locked ($code)" "Hyprland does not report the session as locked"
done
echo 0 >"$work/locked"
echo no >"$work/active"
declines "another session on screen" "the session is not on screen"
echo yes >"$work/active"
restore="$(cat "$work/restore")"
echo '{"option":"misc:allow_session_lock_restore","bool":false}' >"$work/restore"
declines "Hyprland refusing a new lock client" "Hyprland would not let a new shell take the lock over"
echo "$restore" >"$work/restore"
status="$(cat "$work/status")"
for changed in '.presentation = "checking"' '.presentation = "idle"' '.secure = false' 'empty'; do
  jq -c "$changed" <<<"$status" >"$work/status"
  declines "the lock recovered or unlocked ($changed)" "the lock no longer reports a failed presentation"
done
echo "$status" >"$work/status"
monitors="$(cat "$work/monitors")"
for changed in '.[0].dpmsStatus = false' '.[0].disabled = true' 'del(.[0])' 'empty'; do
  jq -c "$changed" <<<"$monitors" >"$work/monitors"
  declines "the missing monitor is off or gone ($changed)" "no monitor that is on is missing the lock"
done
echo "$monitors" >"$work/monitors"

touch "$work/no-eval" "$work/no-keyword"
declines "windows that could show" "Hyprland could show the windows while the lock changes hands"
echo '""' >"$work/delay"
declines "an unknown delay" "Hyprland's lockdead_screen_delay is unknown"
echo 1000 >"$work/delay"
rm -f "$work/no-keyword"

echo 1 >"$work/failures"
"$plugin/recover-lock" restart "$(cat "$work/shell.pid")" >/dev/null
check "a lock already secure counts as recovered" "$? $(grep -c restart-shell "$work/calls")" "0 1"
check "a Hyprland without eval takes the keyword" "$(cat "$work/delay")" "0"
rm -f "$work/no-eval"

setup
echo 1 >"$work/failures"
jq -c . <<<"$status" >"$work/status"
tool omarchy-shell <<'E1'
kill -0 "$(cat "$WORK/shell.pid")" 2>/dev/null && cat "$WORK/status"
E1
"$plugin/recover-lock" restart "$(cat "$work/shell.pid")" >/dev/null
check "a failed restart is tried again" "$? $(grep -c restart-shell "$work/calls")" "0 2"

setup
echo 9 >"$work/failures"
"$plugin/recover-lock" restart "$(cat "$work/shell.pid")" >/dev/null
check "and only once" "$? $(grep -c restart-shell "$work/calls")" "1 2"

"$plugin/recover-lock" nonsense
check "an unknown command does nothing" "$?" "2"
check "no runtime directory, no restart" \
  "$(env -u XDG_RUNTIME_DIR "$plugin/recover-lock" restart 1 2>/dev/null || echo refused)" "refused"

if [[ $failures -gt 0 ]]; then
  printf 'recover: %s checks failed\n' "$failures" >&2
  exit 1
fi
echo "recover: all checks passed"
