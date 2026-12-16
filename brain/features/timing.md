# Timing

**Pre-lock wait.** 150 ms (`Model.STABILIZE_MS`) between a lock request and
the session lock, long enough for the captures (about 70 ms for three
monitors). If a monitor was added or removed in the last 2 s
(`HOTPLUG_WINDOW_MS`), or changes during the wait, it is upstream's 500 ms
(`HOTPLUG_STABILIZE_MS`) instead: locking while outputs come and go can leave
one without a lock surface. Before suspend this matters most, as the lid or
the dock often changes the outputs then.

**Unlock hold.** 450 ms (`Model.UNLOCK_FADE_MS`) after a successful
authentication, for the reverse fade.

**Blanking.** 30 s without input on the lock screen turns the displays off
(`blank_after` in [settings.md](settings.md), `idleBlankTimer.idleMs`;
upstream 5 s). The same delay applies after a media key lights the screen.
A wake after sleep gives the lock 15 s (`resumeMs`). Opening the lid wakes the
screen and fingerprint reader on systems that send `omarchy-shell lock wake`.
Changing the idle delay takes effect on the next wake while preserving any
remaining resume grace.

## Sources

- [src/Model.mts](../../src/Model.mts), [omarchy/arzaroth.veil/Service.qml](../../omarchy/arzaroth.veil/Service.qml)
