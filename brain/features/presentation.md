# Presentation check

`secure` says the session is locked, not that anyone can see the lock. On
2026-12-24 every lock surface stopped drawing 0.13 s after the lock and
`lock status` kept reporting `secure: true` for 25 hours. Veil now checks that
each screen's lock surface keeps drawing, and says so when one does not.

## What can go wrong

Qt asks the compositor for a frame callback just before each `eglSwapBuffers`.
A failed swap commits nothing, so that callback never comes. After 100 ms Qt
treats the window as hidden and never draws it again, even once swaps would
work. Hyprland keeps showing the last frame it got, if any.

## Why the check counts frames

No signal QML can see means "presented":

- `frameSwapped` also fires for a failed swap: Qt logs the error and reports
  success. `sceneGraphError` does not fire.
- Hyprland sends `secure` once every active output rendered with a mapped lock
  surface, or after 5 s without one.

So the check asks for a frame every 150 ms. A stalled surface swaps two or
three more frames and then none. One that swaps at least 5 frames over at
least 1 s had its earlier frames taken by the compositor. That does not prove
that the panel is lit, or that the pixels are right.

## The check

It starts when the lock is `secure`, when a blanked lock wakes, and when a
monitor comes or goes. It pauses while Veil has the displays off, since a dark
output answers no frames.

1. A screen that has not presented after 3 s is logged as
   `lock-not-presented: <screens> check=1/4`.
2. Three more checks follow, 1, 3 and 9 s apart. A surface whose callback was
   only late passes one of them (`lock-presented: check=2/4`).
3. After the fourth check it logs `gave up after 4 checks` and stops. A new
   frame from a missing surface, a wake or a hotplug starts it again.

## A new shell when the check gives up

Nothing in QML brings a stalled surface back:

| Tried | Result |
|---|---|
| `update()`, `releaseResources()`, resizing, new content | The window stays stalled |
| Hiding and showing the window | Quickshell aborts the shell |
| `Quickshell.reload(true)`, a new `WlSessionLock` | Wayland protocol error, the shell exits |
| Unplugging and replugging the monitor | A new surface that draws |

The session stays locked in all of them, so Veil replaces the shell. Once the
check has failed and no password is being checked, the service starts
`bin/recover-lock` with `systemd-run --user`, since it has to outlive the shell.

The helper restarts nothing unless all of this holds:

- The pid it got is the shell, and this lock has had no restart yet.
- The login session is the one on screen. Nothing draws behind another VT.
- Hyprland has `misc:allow_session_lock_restore` on, or a new shell could not
  take the lock over.
- `omarchy-hyprland-session-locked` says the session is locked.
- `lock status` still says `secure` and `presentation: failed`, and a monitor
  that misses the lock is on.
- `misc:lockdead_screen_delay` could be set to 0.

That last one keeps the windows hidden. Hyprland blocks input for as long as the
session is locked, but when a new client takes the lock over it draws the
windows until that client is `secure` or this delay (1 s by default) has passed.
With the default, the desktop showed for about a frame in 2 of 3 restarts.

The helper then sends the shell SIGKILL, stops its launcher
(`omarchy-launch-shell`, which would start another shell) and runs
`omarchy-restart-shell`. That finds a lock without a client and locks again. The
order matters: a launcher told to stop sends SIGTERM to a live shell, and no
shutdown code should run while it holds the lock. Hyprland keeps the session
locked in between and shows its own "lock screen app died" screen. The bar and
other shell surfaces close and come back.

**One restart per lock.** The record is `$XDG_RUNTIME_DIR/arzaroth-veil-restarted`,
written before the kill. It holds the delay to give back to Hyprland.
Only `releaseLock()`, after a successful authentication, deletes it: the new
shell's own lock must not, or a driver that keeps failing would restart it
forever. While it exists `bin/snapshot` captures nothing, since it would capture
Hyprland's screen. If the record is left behind, later locks are still checked
but not recovered, and the delay stays 0, until the next unlock through Veil or
the next login.

The service logs `lock-recovery: asking for a new shell`. The helper's own
messages are in `journalctl --user -u arzaroth-veil-recover-lock`. If it
declined or failed, recover by hand from a TTY or over SSH: stop the shell
process, then run `omarchy-restart-shell`.

A surface that gets no graphics context at all is different. Nothing handles
its `sceneGraphError`, so Qt aborts the shell, `omarchy-launch-shell` starts
another and the stranded-lock recovery locks again. Handling that signal would
leave a blank lock instead. The launcher gives up after 5 relaunches in a minute.

## Status

`omarchy-shell lock status` adds four fields and changes none:

| Field | Meaning |
|---|---|
| `presented` | Every screen passed the latest check |
| `presentation` | `idle`, `checking`, `retrying`, `presented` or `failed` |
| `presentAttempt` | The latest check, 1 to 4 |
| `unpresented` | Screens that have not passed it |

`presented` is false while a check runs, so act on `presentation == "failed"`.

`omarchy-restart-shell` refuses to run while `.secure or .requested`, which is
still true for a stalled lock. That is why the helper stops the shell first. To
let it through, upstream would need
`(.secure or .requested) and .presentation != "failed"`.

## Snapshots

After a missed check, later locks take no snapshot until one presents. Whether
the captures add to the graphics load that fails is not known. They were not
needed for it: the same swap errors hit other surfaces with nothing locked.
They still run in parallel, because one at a time may not fit the 150 ms wait.

## Sources

- [PresentationWatch.qml](../../omarchy/arzaroth.veil/PresentationWatch.qml), [FrameProbe.qml](../../omarchy/arzaroth.veil/FrameProbe.qml), [bin/recover-lock](../../omarchy/arzaroth.veil/bin/recover-lock), [src/Model.mts](../../src/Model.mts)
- Qt 6.12.1: `QWaylandGLContext::swapBuffers`, `QRhiGles2::endFrame`, `QWaylandWindow::waitForFrameSync`
- Quickshell `2b4501a`: `LockWindowExtension::setVisible`, `WlSessionLock::~WlSessionLock`
- Omarchy 4.6.2: `omarchy-launch-shell`, `omarchy-restart-shell`
- Hyprland 0.57.2: `CSessionLockManager::onLockscreenRenderedOnMonitor`, `shallConsiderLockMissing`, `IHyprRenderer::renderAllClientsForWorkspace`
