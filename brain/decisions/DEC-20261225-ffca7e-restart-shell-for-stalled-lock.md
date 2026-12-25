# DEC-20261225-ffca7e Restart the shell for a stalled lock

**Kind** Rule

**Status** active

**Supersedes** DEC-20261225-6274b7

**Who** The maintainer asked to never unlock and to have a design that needs a new process proposed first, then approved this one, with its limit of one restart per lock. The agent chose the checks before the kill, the kill order and where the restart is recorded.

**When** 2026-12-25

**What** Veil does not try to rebuild a stalled lock surface in the running shell. When the presentation check gives up, `bin/recover-lock` stops the shell and runs `omarchy-restart-shell`, which locks again with new surfaces. It does this once per lock and only after confirming that Hyprland holds the lock. It never unlocks.

**Why** Nothing reachable from QML revives a stalled window: hiding and showing it aborts the shell, and a hard reload or a new `WlSessionLock` ends it with a protocol error. The compositor keeps the session locked while it has no lock client. It does draw the windows for a moment when a new client takes over, so the helper sets `misc:lockdead_screen_delay` to 0 first and declines if it cannot. It closes the bar and every other shell surface, which is why it is the last step and has a limit. A driver that keeps failing would otherwise restart the shell for as long as the session is locked.

**Where** `omarchy/arzaroth.veil/bin/recover-lock`, `omarchy/arzaroth.veil/bin/snapshot`, `src/Model.mts#recoveryCommand`, `src/Model.mts#recoveryDue`, `omarchy/arzaroth.veil/Service.qml#startRecovery`, `brain/features/presentation.md`, `tests/recover/run.sh`

**Tests** `tests/recover/run.sh` covers the kill order, each refusal and the limit. `tests/js/service.test.mjs` checks that only an unlock clears the record. `tests/js/presentation.test.mjs` and `tests/qml/presentation.qml` cover when the restart is due.

**Evidence** Each in-process way was tried on 2026-12-25 in a headless sway with failing swaps. The restart ran in a sandboxed Hyprland 0.57.2 with the real service, helper and Omarchy tools. Taking the lock over showed the windows in 2 of 3 restarts with the default delay, and in none of 13 with 0.

**Revisit** When Quickshell can recreate one lock surface, `omarchy-restart-shell` accepts a lock that failed to present, or Hyprland hides the windows while a lock changes hands.
