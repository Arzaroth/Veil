# DEC-20261218-8fdb2d Default the clock to the bar's format and the name to the full name

**Kind** Rule

**Status** active

**Who** The maintainer committed it with Claude as co-author; who proposed it is unknown.

**When** 2026-11-09

**What** Unset `time_format` and `date_format` follow the bar clock (`omarchy.clock`'s format under `bar.layout` in `shell.json`, read only), split into a time and a date without seconds. A time part needs an hour or a minute and a date part a day of the month and a month, or Veil's default is used. Unset `display_name` is the GECOS full name, else the capitalized login.

**Why** The reason for following the bar and the account over fixed defaults is unknown; the commits state only the behaviour. The day-and-month condition exists because Omarchy's stock clock, `dddd HH:mm`, turned the lock's date into a bare weekday.

**Where** `src/Model.mts#barClockFormat` `src/Model.mts#splitClockFormat` `src/Model.mts#withIsoWeek` `src/Model.mts#gecosName` `omarchy/arzaroth.veil/Service.qml#shellConfigFile` `omarchy/arzaroth.veil/Service.qml#fullNameProc`

**Tests** `tests/js/clock.test.mjs` covers the split, the bar walk, ISO weeks and GECOS parsing, with Omarchy's shipped `tests/js/fixtures/omarchy-shell.json` as a fixture. `tests/js/settings.test.mjs` checks that unset formats follow the bar clock and the name follows the full name.

**Evidence** 1ec8311 and 492e787 on 2026-11-09, with fixes c6a4394 (read `bar.layout`) and a7dc753 (the day-and-month rule) the same day, released in 0.2.0. The [lock screen page](../features/lock-screen.md) describes the defaults.

**Revisit** If Omarchy moves the bar clock or changes its default format.
