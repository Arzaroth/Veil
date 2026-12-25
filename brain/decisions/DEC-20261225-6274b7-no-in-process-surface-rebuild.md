# DEC-20261225-6274b7 No in-process surface rebuild

**Kind** Rule

**Status** superseded

**Who** The maintainer asked to prefer rebuilding the surface, never to unlock, and to have a design that needs a new process proposed before it is built. The agent tested the ways to rebuild.

**When** 2026-12-25

**What** Veil does not try to rebuild a stalled lock surface. It reports the failure. Restarting the shell to recover is proposed and waits for the maintainer.

**Why** Nothing reachable from QML revives a stalled window. Hiding and showing it aborts the shell. A hard reload or a new `WlSessionLock` ends it with a protocol error. Replugging the monitor works but moves windows and sets a new display mode while the driver is failing. A restart keeps the session locked but closes the bar and every other shell surface.

**Where** `omarchy/arzaroth.veil/PresentationWatch.qml`, `brain/features/presentation.md`

**Tests** `tests/js/service.test.mjs` rejects lock, PAM and window visibility changes in the watch.

**Evidence** Each way was tried on 2026-12-25 in a headless sway with failing swaps.

**Revisit** When the maintainer decides on the restart, or Quickshell can recreate one lock surface.
