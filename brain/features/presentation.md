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

## What it cannot do

**It does not bring a stalled surface back.** Nothing in QML can:

| Tried | Result |
|---|---|
| `update()`, `releaseResources()`, resizing, new content | The window stays stalled |
| Hiding and showing the window | Quickshell aborts the shell |
| `Quickshell.reload(true)`, a new `WlSessionLock` | Wayland protocol error, the shell exits |
| Unplugging and replugging the monitor | A new surface that draws |

The session stays locked in all of them. To recover by hand from a TTY or over
SSH, stop the shell process, then run `omarchy-restart-shell`: it finds the
lock without an owner and locks again with new surfaces.

A surface that gets no graphics context at all is different. Nothing handles
its `sceneGraphError`, so Qt aborts the shell, Quickshell restarts it and the
stranded-lock recovery locks again. Handling that signal would leave a blank
lock instead. Quickshell does not restart a shell under 10 seconds old.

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
still true for a stalled lock. To let it through, upstream would need
`(.secure or .requested) and .presentation != "failed"`. Its relock would then
have to stop the old shell first, as it does for a stranded lock.

## Snapshots

After a missed check, later locks take no snapshot until one presents. Whether
the captures add to the graphics load that fails is not known. They were not
needed for it: the same swap errors hit other surfaces with nothing locked.
They still run in parallel, because one at a time may not fit the 150 ms wait.

## Sources

- [PresentationWatch.qml](../../omarchy/arzaroth.veil/PresentationWatch.qml), [FrameProbe.qml](../../omarchy/arzaroth.veil/FrameProbe.qml), [src/Model.mts](../../src/Model.mts)
- Qt 6.12.1: `QWaylandGLContext::swapBuffers`, `QRhiGles2::endFrame`, `QWaylandWindow::waitForFrameSync`
- Quickshell `2b4501a`: `LockWindowExtension::setVisible`, `WlSessionLock::~WlSessionLock`
- Hyprland 0.57.2: `CSessionLockManager::onLockscreenRenderedOnMonitor`
