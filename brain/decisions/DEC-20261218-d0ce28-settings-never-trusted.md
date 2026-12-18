# DEC-20261218-d0ce28 Read settings, never trust them

**Kind** Rule

**Status** active

**Who** The maintainer wrote the rule into the project instructions in a commit co-authored by Claude; who proposed it is unknown.

**When** 2026-11-05

**What** The settings file is the user's, edited by hand. `parseToml` reads its flat `key = value` lines and `readSettings` keeps each key only if it has the right type and range, and returns a problem line for everything else, which the service logs as `veil: ...`. A broken file or a bad value never stops the lock: it falls back to the default.

**Why** A lock screen that fails on a typo in a hand-edited file would leave the user without a working lock view.

**Where** `src/Model.mts#readSettings` `src/Model.mts#KNOWN_KEYS` `src/Model.mts#resolveSettings` `src/Model.mts#DEFAULTS` `omarchy/arzaroth.veil/Service.qml#applySettings`

**Tests** `tests/js/settings.test.mjs` covers each type and range rule, unknown keys and the defaults. `tests/js/toml.test.mjs` covers the lines the reader reports and skips.

**Evidence** The rule entered CLAUDE.md in f980ad6 on 2026-11-05 with validated settings (c5bf1ac). It now lives in AGENTS.md under "Settings are read, never trusted". The [settings page](../features/settings.md) lists the keys and limits.

**Revisit** If settings start coming from a source the shell validates for Veil.
