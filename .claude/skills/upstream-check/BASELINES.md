# Baselines

## omacom/omarchy, shell/plugins/lock/ (branch quattro)

- Checked 2026-12-14 through `02e76235e876`. Installed Omarchy 4.6.1-1
  matches the upstream lock directory byte for byte.
- Baseline is `8337222b108f` (2026-12-01 UTC), the last lock change.
- Veil originally imported Omarchy 4.5.0-3 (`1843592f2116`) in `deff04d`.
- Nothing pending.

### Carried since the original import

- `3869d66520b6` Re-blank after a media key wakes the display, using Veil's configured delay.
- `eb7cfd015d72` Wake the display and fingerprint reader on resume from a blanked lock.
- `2f5ef897ea90` Settle each password attempt once and clear pending credentials on a late error.
- `cc0be74d2fc5` Match the desktop still cache by output and file signature when available. The scoped shell API currently returns no background service, so Veil keeps its private preload.
- `59d5871c65d6` Declare the lock clone and publish lock state through the unlock fade. Keep the settings reload in the same request handler.
- `98ae695d2818` Keep Veil's shake with initialization, reset and reduced-motion guards.
- `8337222b108f` Add `lock wake` for lid opening and preserve the resume grace period.
