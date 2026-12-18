# DEC-20261218-1caf80 Name the blank delay blank_after, in seconds

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** The blank delay setting is `blank_after` in whole seconds, like `shell.json`'s own `idle` keys, not `idleMs` as the QML property is named.

**Why** The setting follows the units and naming the user already sees in `shell.json`'s `idle` keys rather than an internal property name.

**Where** `src/Model.mts#readSettings` `src/Model.mts#BLANK_AFTER_MIN_S` `src/Model.mts#BLANK_AFTER_MAX_S` `omarchy/arzaroth.veil/Service.qml#idleMs`

**Tests** `tests/js/settings.test.mjs` checks that blank_after is whole seconds within bounds and that the resolved delay is in milliseconds.

**Evidence** Unnumbered entry of the retired register, first written in f980ad6 on 2026-11-05 as `blankAfter` on the `shell.json` entry, renamed to `blank_after` when settings moved to `config.toml` in 7dd960c.

**Revisit** If omarchy-shell changes the units of its own `idle` keys.
