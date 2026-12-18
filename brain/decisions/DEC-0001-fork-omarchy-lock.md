# DEC-0001 Fork omarchy.lock rather than wrap it

**Kind** ADR

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed the fork is unknown.

**When** 2026-11-05

**What** Veil is a copy of `omarchy.lock` (via `omarchy plugin clone`) with its view replaced and small hooks in `Service.qml`, not a separate overlay on top of the stock lock.

**Why** Only the lock service may draw on the `WlSessionLockSurface`, and the fade needs the surface. A copy keeps upstream's authentication code verbatim.

**Where** `omarchy/arzaroth.veil/Service.qml` `omarchy/arzaroth.veil/LockView.qml` `omarchy/arzaroth.veil/poster.sh` `omarchy/arzaroth.veil/manifest.json#clonedFrom`

**Tests** `tests/js/manifest.test.mjs` asserts that the manifest is cloned from omarchy.lock and keeps Service.qml as the service entry point. No automated test compares the files with upstream; the upstream-check skill does that by hand.

**Evidence** Listed as 0001 in the retired register, written in 7ff422f on 2026-11-05. The import of the stock plugin from Omarchy 4.5.0-3 is deff04d, the same day. The [overview](../architecture/overview.md) marks which plugin files are still upstream's.

**Revisit** If omarchy-shell lets another plugin draw over the session lock, or upstream exposes hooks that make the copy unnecessary.

**Alternatives** An overlay layer-shell window was rejected: the session lock hides everything but its own surfaces. hello-lock's approach, the same fork with far more on top, was rejected because Veil wants a quiet lock.

**Consequences** Upstream fixes have to be carried over; the `upstream-check` skill exists for that.
