# DEC-0002 Start the fade on secure

**Kind** Rule

**Status** superseded

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** `LockView.reveal` starts when `presented` turns true, bound to `sessionLock.secure`, not when the view is created. The fade in is 700 ms, ease-in-out.

**Why** The surfaces are created about 200 ms before Hyprland shows them (`session-locked` then `secure` in the log). With an ease-out curve the first 200 ms are most of the movement, so the fade looked like a jump.

**Where** `omarchy/arzaroth.veil/LockView.qml` `omarchy/arzaroth.veil/Service.qml`

**Tests** `tests/qml/lockview.qml` asserts that nothing is revealed before presented.

**Evidence** Listed as 0002 in the retired register, written in 7ff422f on 2026-11-05. The change itself is 33f4d11, the same day. [DEC-0102](DEC-0102-secure-reveal.md) restated the rule on 2026-12-18 and replaces this record without changing it.

**Revisit** When the compositor changes the relationship between creation and presentation.
