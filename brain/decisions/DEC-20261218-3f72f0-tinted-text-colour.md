# DEC-20261218-3f72f0 Tint the lock text instead of using white

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** The text colour `ink` is the theme's lock text colour tinted 60% towards white, not a fixed white. Errors keep the theme's error colour.

**Why** It keeps the theme's hue on light and dark themes.

**Where** `omarchy/arzaroth.veil/LockView.qml#ink`

**Tests** No automated test asserts the colour. `tests/qml/run.sh` only proves that the view loads with it.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05. The lighter text landed in 8342f64 the same day to read over bright wallpapers. The [view page](../architecture/view.md) describes `ink`.

**Revisit** If the theme gains a dedicated lock text colour meant for blurred wallpapers.
