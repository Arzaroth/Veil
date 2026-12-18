# DEC-20261218-f90e74 Keep the lock lit for 30 s before blanking

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** Blanking waits 30 s by default, not upstream's 5 s.

**Why** The lock screen is meant to be looked at.

**Where** `src/Model.mts#DEFAULTS` `omarchy/arzaroth.veil/Service.qml#idleBlankTimer`

**Tests** `tests/js/settings.test.mjs` checks that the resolved default delay is 30000 ms.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05. The delay changed in dc0049b the same day. Since 0.2.0 the user can override it with `blank_after`.

**Revisit** If the lock screen stops showing information worth reading.
