# DEC-0102 Start the fade when the compositor secures the lock

**Kind** Rule

**Status** active

**Who** Original decision maker unknown. Codex recorded the surviving evidence on 2026-12-18.

**When** unknown

**What** Start LockView.reveal when presented follows sessionLock.secure.

**Why** The compositor creates the surfaces roughly 200 ms before displaying them. Starting the fade at creation hid most of the movement and made the transition jump.

**Where** `omarchy/arzaroth.veil/LockView.qml` `omarchy/arzaroth.veil/Service.qml`

**Tests** `tests/qml/lockview.qml`

**Evidence** [Original decision 0002](../decisions.md#0002-start-the-fade-on-secure)

**Revisit** When the compositor changes the relationship between creation and presentation.
