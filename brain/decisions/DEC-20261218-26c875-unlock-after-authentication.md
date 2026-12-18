# DEC-20261218-26c875 Start the unlock fade only after authentication succeeds

**Kind** Rule

**Status** active

**Who** The maintainer wrote the rule into the project instructions in a commit co-authored by Claude; who proposed it is unknown. The relock cancellation was added in a maintainer commit co-authored by Codex.

**When** 2026-11-05

**What** `finishUnlock()` runs only on `PamResult.Success`. It does not unlock: it sets `unlocking` and starts `unlockFadeTimer` (`UNLOCK_FADE_MS`, 450 ms), and `releaseLock()` unlocks afterwards. While `unlocking`, input is off and a second success is ignored. A lock request during the fade calls `cancelUnlock()` and restarts authentication on the existing lock.

**Why** Veil changes what the lock looks like, never how it decides to unlock, so every visual of the unlock starts after authentication has succeeded, never before. The password path stays Omarchy's.

**Where** `omarchy/arzaroth.veil/Service.qml#finishUnlock` `omarchy/arzaroth.veil/Service.qml#releaseLock` `omarchy/arzaroth.veil/Service.qml#cancelUnlock` `omarchy/arzaroth.veil/Service.qml#unlockFadeTimer` `omarchy/arzaroth.veil/Service.qml#inputEnabled` `src/Model.mts#UNLOCK_FADE_MS`

**Tests** `tests/js/service.test.mjs` runs the service handlers with fake PAM events and checks that a success starts one fade, that a trailing error has no effect, that a second lock request cancels the fade until a new success, and that the lock stays published until a new request owns it.

**Evidence** The unlock hold landed in 6416e78 on 2026-11-05 and the rule in CLAUDE.md in 7ff422f the same day; it now lives in AGENTS.md under "The password path is Omarchy's, untouched". 1247a50 added the cancellation on 2026-12-14 and 1e3e82a, following omarchy 59d5871c, keeps the lock state published through the fade. The [lock service page](../architecture/lock-service.md) lists Veil's hooks.

**Revisit** If upstream's lock service gains its own unlock transition.
