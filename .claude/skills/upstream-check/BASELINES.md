# Baselines

## omacom/omarchy, shell/plugins/lock/ (branch quattro)

- Checked 2026-12-25 through `fea278329ffa`. Installed Omarchy 4.6.2-1
  matches the lock directory as of `b610b2b05c47`.
- Baseline is `950c0ec740fa` (2026-12-20 UTC), the last lock change.
- Veil originally imported Omarchy 4.5.0-3 (`1843592f2116`) in `deff04d`.
- Nothing pending.

### Carried since the original import

- `950c0ec740fa` Show a finger on the reader and each rejection. `LockView.qml` merged by hand: upstream's `viewReady` is Veil's `started`, and the placeholder keeps Veil's colour.
- `b610b2b05c47` Drop the idle monitor's test-only object name.
- `031abc96ba8c` Wake the fingerprint reader on input that never reaches the lock.
- `3869d66520b6` Re-blank after a media key wakes the display, using Veil's configured delay.
- `eb7cfd015d72` Wake the display and fingerprint reader on resume from a blanked lock.
- `2f5ef897ea90` Settle each password attempt once and clear pending credentials on a late error.
- `cc0be74d2fc5` Match the desktop still cache by output and file signature when available. The scoped shell API currently returns no background service, so Veil keeps its private preload.
- `59d5871c65d6` Declare the lock clone and publish lock state through the unlock fade. Keep the settings reload in the same request handler.
- `98ae695d2818` Keep Veil's shake with initialization, reset and reduced-motion guards.
- `8337222b108f` Add `lock wake` for lid opening and preserve the resume grace period.
