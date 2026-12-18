# DEC-20261218-a84c5a Wait 150 ms before locking, 500 ms around a hotplug

**Kind** Rule

**Status** active

**Who** Upstream Omarchy chose the 500 ms hotplug wait. Veil's 150 ms on stable screens was recorded by the maintainer in a commit co-authored by Claude; who proposed it is unknown.

**When** 2026-11-05

**What** The pre-lock wait is 150 ms (`STABILIZE_MS`) on stable screens and upstream's 500 ms (`HOTPLUG_STABILIZE_MS`) when a monitor changed in the last 2 s (`HOTPLUG_WINDOW_MS`) or changes during the wait, rather than 500 ms always or no wait. Do not shorten the hotplug path.

**Why** 150 ms is long enough for the captures (about 70 ms for three monitors). Upstream added the 500 ms in "Delay session lock during display hotplug" (omarchy eb3cb5225) because locking while outputs come and go can leave one without a lock surface, which matters most before suspend.

**Where** `src/Model.mts#STABILIZE_MS` `src/Model.mts#HOTPLUG_STABILIZE_MS` `src/Model.mts#HOTPLUG_WINDOW_MS` `src/Model.mts#stabilizeDelayMs` `omarchy/arzaroth.veil/Service.qml#sessionLockStabilizeTimer`

**Tests** `tests/js/model.test.mjs` checks the short delay on stable screens, the hotplug delay right after a monitor change, and that the short delay stays below the hotplug one.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05. The wait landed in a4a8b10 the same day. The [timing page](../features/timing.md) gives the measurements.

**Revisit** If captures stop fitting inside 150 ms or upstream changes its hotplug delay.

**Alternatives** 500 ms always slows every lock. No wait leaves no time for the captures.
