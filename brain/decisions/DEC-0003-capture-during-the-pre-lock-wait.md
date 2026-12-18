# DEC-0003 Capture with grim during the pre-lock wait

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** `bin/snapshot` runs `grim` per output while the pre-lock wait runs, into `$XDG_RUNTIME_DIR`; a capture that lands after the lock is dropped.

**Why** Inside the lock a screencopy would capture the lock itself, so the capture has to happen before. The wait was already there; three outputs take about 70 ms, inside the 150 ms.

**Where** `omarchy/arzaroth.veil/bin/snapshot` `omarchy/arzaroth.veil/Service.qml#snapshotProc` `src/Model.mts#snapshotCommand` `src/Model.mts#parseSnapshots`

**Tests** `tests/snapshot/run.sh` runs the helper with a fake grim and checks the output lines and that a failed output is left out. `tests/js/model.test.mjs` checks the command line and the parsing of its output. No automated test asserts that a capture finishing after the lock is dropped.

**Evidence** Listed as 0003 in the retired register, written in 7ff422f on 2026-11-05. The snapshot fade landed in 21f43c2 the same day.

**Revisit** If Quickshell can capture the desktop from inside the lock without seeing the lock surface, or captures stop fitting inside the wait.

**Alternatives** Quickshell's `ScreencopyView` in the lock view was rejected: it would see the lock surface. Holding the lock until the capture is done was rejected: it would slow every lock, including the one before suspend.

**Consequences** A screen whose capture misses the wait falls back to the wallpaper-only fade.
