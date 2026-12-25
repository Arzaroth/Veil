# Lock service

`Service.qml`: upstream's lock service plus Veil's hooks. The rules a change
must keep are in `AGENTS.md` ("The password path is Omarchy's", "Never leave
the machine without a lock", "The snapshot is private").

## Lock

1. `beginLock()` refuses without the password PAM config, stops any unlock
   hold in progress, records `lockedAtMs` and calls `captureSnapshots()` on a
   fresh lock, then `queueSessionLock()`.
2. `queueSessionLock()` sets the pre-lock wait from
   `Model.stabilizeDelayMs(now, screensChangedAtMs)`: 150 ms, or 500 ms if a
   monitor changed in the last 2 s. `onScreensChanged` records the change and,
   if the wait is running, restarts it at 500 ms.
3. `requestSessionLock()` sets `sessionLock.locked = true` once the wait is
   over and a real screen exists. `secure` follows when Hyprland shows the
   surfaces; each `LockView` gets `presented: sessionLock.secure`.

The shell recognizes Veil as a clone of `omarchy.lock`. When the shell
supplies `publishSessionLocked`, `syncSessionLocked()` reports a request,
a compositor lock or a stranded lock. The 450 ms fade holds the session lock.
`releaseLock()` publishes again after releasing it. Another IPC lock request
during the fade calls `cancelUnlock()`, stops the timer and resets authentication
on the existing surface without taking new snapshots. If fingerprint enrollment
is unknown, the service probes again. A stranded lock stays published while
PAM availability is rechecked and until the new request takes over or the
compositor probe clears it.

## Wallpaper

`lockWallpaperRequest()` uses the desktop still's version and decode size
when the background service confirms a matching output, path and signature
(mtime with fractional seconds, size and inode). While unlocked, an in-flight
desktop decode can defer the preload. An active lock never waits for it.

The scoped plugin API currently limits service lookup to the plugin itself.
When no desktop entry is available, a hidden image preloads the wallpaper or
video poster at the output's logical size using a separate `?lockv=` cache key.

## Snapshots

- `captureSnapshots()` bumps `snapshotEpoch`, clears `snapshotFiles`, and runs
  `bin/snapshot capture <epoch> <outputs...>` (`Model.snapshotCommand`,
  `Model.screenNames`).
- `snapshotProc.onExited` keeps the result (`Model.parseSnapshots`, output
  name to file) only if the epoch matches, the lock is still requested and
  the session is not locked yet. Otherwise it is dropped, and cleaned if the
  lock was abandoned.
- `snapshotCleanTimer` deletes the files 3 s after the session locks;
  `dropSnapshots()` clears the map and the files when it unlocks.
- Each lock surface passes `snapshotFiles[screen.name]` to its view.
- `captureSnapshots()` takes none while `presentationWatch.presentation.suspect`
  is set, which a missed presentation check does until a lock presents.
  `bin/snapshot` itself captures nothing in a shell that replaced a stalled one.

## Presentation

`presentationWatch` runs while the lock is requested and `secure` and not
`unlocking`, paused while `fingerprintPaused` marks the displays off. Each lock surface holds a
`FrameProbe` that counts its window's `frameSwapped`. The decisions are in
`Model.stepPresentation`. The watch only logs and feeds `lock status`: it never
touches `sessionLock` or PAM. When it gives up, `recoveryDue` turns true and
`startRecovery()` runs `bin/recover-lock`, which replaces the whole shell, once
per lock; `releaseLock()` clears that limit. See
[../features/presentation.md](../features/presentation.md).

## Unlock

A password error and completion can both fire. Only the first callback for
an active attempt settles it and clears the pending password. A callback
after dismissal cannot increment the failure count or start the fade.
On `PamResult.Success` (password or fingerprint)
`finishUnlock()` sets `unlocking` and starts `unlockFadeTimer`
(`Model.UNLOCK_FADE_MS`, 450 ms); input is off meanwhile. `releaseLock()` is
upstream's unlock: it clears the request, stops the timers and sets
`sessionLock.locked = false`. When the session reports unlocked, the hold and
the snapshots are cleared.

## Settings

A `FileView` (`settingsFile`) watches `configPath`
(`~/.config/veil/config.toml`); a missing file is read again on each lock
request and preview (`rereadMissingConfig`, from `onLockRequestedChanged` and
`onPreviewVisibleChanged`, not from `beginLock`); each load goes through
`Model.readSettings` (problems logged as `veil: ...`) into `settingsRead`, and
`settings` is `Model.resolveSettings` of it with the user, home,
`barClockFormat` (`shellConfigFile`, a second watched `FileView` on
`shell.json`, read only) and `fullName` (`fullNameProc`, `getent passwd` at
start). Both the
lock surfaces' views and the preview get `settings`. See
[../features/settings.md](../features/settings.md).

## Blanking

`idleBlankTimer.idleMs` follows `settings.blankAfterMs` (30 s by default).
`lockIdleMonitor` covers media keys that never reach the lock surface. It
leaves active password checks and pending countdowns alone, and wakes a paused
reader when input resumes. The countdown leaves the blank to it while input is
active. A finger on the reader or a fresh rejection (`fingerprintHoldsDisplay`)
holds the blank as a password check does. `fingerprintMonitorProc` runs
`gdbus monitor` on fprintd while locked with a finger enrolled. It only shows
a scan: PAM alone decides the unlock. The sleep watch,
a returning monitor after sleep and the lid helper's `lock wake` IPC both call `runWake()`. The first to notice
sleep restores the fingerprint retry grace and requests a 15 s countdown.
The timer tracks that deadline in `resumeUntil`. A subsequent wake uses the
longer of the remaining grace period and the current configured delay.

## Sources

- [omarchy/arzaroth.veil/Service.qml](../../omarchy/arzaroth.veil/Service.qml): `beginLock`, `queueSessionLock`,
  `requestSessionLock`, `captureSnapshots`, `dropSnapshots`, `finishUnlock`,
  `releaseLock`, `snapshotProc`, `snapshotCleanTimer`, `unlockFadeTimer`,
  `idleBlankTimer`; the settings block: `settingsFile`, `shellConfigFile`,
  `fullNameProc`, `applySettings`, `rereadMissingConfig`,
  `warnStaleShellSettings`, `onLockRequestedChanged`, `onPreviewVisibleChanged`
- [src/Model.mts](../../src/Model.mts), [omarchy/arzaroth.veil/bin/snapshot](../../omarchy/arzaroth.veil/bin/snapshot)
