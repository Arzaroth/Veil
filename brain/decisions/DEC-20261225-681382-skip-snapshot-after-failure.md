# DEC-20261225-681382 Skip snapshot after failure

**Kind** Rule

**Status** active

**Who** The maintainer asked whether snapshots should be taken one at a time or skipped under failure. The agent chose to skip them.

**When** 2026-12-25

**What** After a missed presentation check, locks take no snapshot until one presents. Otherwise captures stay parallel.

**Why** Skipping costs only the fade from the windows. The capture is not a known cause: the same swap errors hit other shell surfaces with nothing locked. Three captures take about 70 ms in parallel, so one at a time may miss the 150 ms wait on every lock.

**Where** `omarchy/arzaroth.veil/Service.qml` (capture guard), `src/Model.mts`

**Tests** `tests/js/service.test.mjs`, `tests/js/presentation.test.mjs`

**Evidence** The shell journal of 2026-12-23 and 2026-12-24 shows failed swaps in an earlier shell process while no lock was active. The capture time is from `brain/features/timing.md`.

**Revisit** When a measurement ties the captures to the allocation failures.
