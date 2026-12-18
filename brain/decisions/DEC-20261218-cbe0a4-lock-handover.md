# DEC-20261218-cbe0a4 Never leave the machine without a lock service

**Kind** Rule

**Status** active

**Who** The maintainer wrote the rule into the project instructions in a commit co-authored by Claude; who proposed it is unknown. The 2026-12-14 restoration changes are maintainer commits co-authored by Codex, following Omarchy's clone mechanism.

**When** 2026-11-05

**What** `scripts/install.sh` enables Veil before it disables `omarchy.lock`. If the stock lock will not turn off, it enables the stock lock again before disabling Veil, and leaves Veil enabled if that restoration fails. Uninstall enables the stock lock before removing Veil. The manifest keeps `omarchy.clonedFrom` set to `omarchy.lock` so the shell assigns the authentication capability, accepts lock state from Veil and can restore the stock lock on a native disable.

**Why** A half-done install, rollback or uninstall must leave exactly one lock service, never none.

**Where** `scripts/install.sh#STOCK_ID` `scripts/install.sh#cloneSourceRestores` `omarchy/arzaroth.veil/manifest.json#clonedFrom` `omarchy/arzaroth.veil/manifest.json#capabilities`

**Tests** `tests/install/run.sh` asserts the call order of enable and disable, the rollback, the uninstall and lock ownership before and after a native disable. `tests/js/manifest.test.mjs` checks that the manifest is cloned from omarchy.lock.

**Evidence** The installer is a940abf and the rule entered CLAUDE.md in 7ff422f, both on 2026-11-05. 3d60456 and ab071fa (2026-12-14) restore the stock service before a rollback and register it for restoration on upgrades from older releases. The rule now lives in AGENTS.md under "Never leave the machine without a lock". The [distribution page](../architecture/distribution.md) lists the steps.

**Revisit** If omarchy-shell swaps lock services atomically on its own.
