# DEC-0102 Start the fade when the compositor secures the lock

**Kind** Rule

**Status** active

**Supersedes** DEC-0002

**Who** The maintainer recorded the original entry in a commit co-authored by Claude; who proposed it is unknown. Codex recorded the surviving evidence on 2026-12-18.

**When** 2026-11-05

**What** Start LockView.reveal when presented follows sessionLock.secure. The fade in lasts 700 ms, ease-in-out.

**Why** The compositor creates the surfaces roughly 200 ms before displaying them. Starting the fade at creation hid most of the movement and made the transition jump.

**Where** `omarchy/arzaroth.veil/LockView.qml#reveal` `omarchy/arzaroth.veil/Service.qml#presented`

**Tests** `tests/qml/lockview.qml` asserts that nothing is revealed before presented.

**Evidence** Restates [DEC-0002](DEC-0002-start-the-fade-on-secure.md) from the retired register, written in 7ff422f on 2026-11-05, without changing the rule. The change itself is 33f4d11, the same day.

**Revisit** When the compositor changes the relationship between creation and presentation.
