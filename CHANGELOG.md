# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.4.0] - 2026-12-25

### Added

- `veil --update` installs the latest release, `veil --check-update` prints
  the installed and latest versions as JSON, and `veil --version` prints the
  installed one. The installer links the command into `~/.local/bin`. Coming
  from 0.3.0 or older, run the install command once more to get it.

## [0.3.0] - 2026-12-25

### Added

- The lock shows a finger on the fingerprint reader at once: the field says it
  is checking and the icon pulses. A rejected finger turns the icon red for a
  moment. Neither lets the screen go dark. Carried from Omarchy.
- Veil checks that the lock screen keeps drawing on every monitor. If one
  stops, it is logged as `lock-not-presented` and `omarchy-shell lock status`
  shows it in the new `presented`, `presentation`, `presentAttempt` and
  `unpresented` fields. Veil checks again three times. The next locks skip the
  window snapshot until one draws normally.
- If the lock screen still does not draw after those checks, about 25 seconds,
  Veil restarts the Omarchy shell so that a new one can take the lock over. The
  session stays locked throughout. The bar and other shell windows close and
  come back. This happens at most once per lock.

### Fixed

- Keys that never reach the lock, such as the power key, now wake the
  fingerprint reader on a blanked lock. Carried from Omarchy.
- The plugin ships a `qmldir`, so Quickshell no longer warns that the plugin folder is outside its config folder.

## [0.2.1] - 2026-12-14

### Fixed

- Count a failed password once when PAM sends both callbacks and clear the
  pending password even if the lock has already closed.
- Report the session as locked to Omarchy until the unlock fade finishes.
  A new request during that fade cancels the unlock and resumes fingerprint
  checks. Keep the locked state visible to the shell during lock recovery.
- Restore the stock lock on installer rollback and when disabling Veil after
  an upgrade from an older release.
- Apply a shorter blank delay on the next wake while keeping the remaining
  grace period after sleep.
- Wake a blanked display and resume fingerprint checks after sleep or lid
  opening. Blank again after a media key lights the screen.
- Keep the password field still with reduced motion and when recreating a
  screen after a failed attempt.
- Detect wallpaper replacements more reliably and reuse a matching desktop
  image when the shell makes it available.

## [0.2.0] - 2026-11-09

### Changed

- Settings moved from Veil's entry in `~/.config/omarchy/shell.json` to
  Veil's own `~/.config/veil/config.toml`, with snake_case keys:
  `display_name`, `time_format`, `date_format`, `branding_path`,
  `blank_after`. Settings left in `shell.json` are no longer used: the journal
  names them (`veil: ...`) so you can move them. Disabling the plugin no
  longer forgets them.
- Without `display_name`, the name is your full name from `/etc/passwd`
  (`chfn -f`), and your capitalized login only when that is empty.

### Added

- `branding = false` hides the art at the bottom, and the Omarchy wordmark
  with it. To show your own art instead of Omarchy's, point `branding_path`
  at it.
- Without `time_format` and `date_format`, the clock and the date follow the
  bar clock's format, seconds left out. The date follows only when the bar
  shows a day and a month, so the stock bar keeps the full date. `ww` in a
  date format shows the ISO week, as on the bar.

## [0.1.0] - 2026-11-05

### Added

- The lock opens on a capture of your windows, which blur and dissolve into
  the blurred wallpaper while the clock and the rest fade in; unlocking plays
  the same fade in reverse.
- A large clock and the date, your name above the password field, a line with
  the battery and how long the screen has been locked, and the branding art
  from `~/.config/omarchy/branding/about.txt` at the bottom.
- A short shake of the password field on a wrong password.
- `scripts/install.sh` to swap Omarchy's lock for Veil, and `--uninstall` to
  swap it back.
- Settings on Veil's entry in `~/.config/omarchy/shell.json`: `displayName`,
  `timeFormat`, `dateFormat`, `brandingPath` and `blankAfter` (seconds),
  applied as soon as the file is saved. Bad values and unknown keys are
  ignored with a warning in the journal.
- Releases: each version is published on GitHub as `veil-x.y.z.tar.gz` with
  `SHA256SUMS`, and `install.sh` piped from `curl` installs the latest one
  (or `--version x.y.z`) after checking its checksum, no clone needed.

### Changed

- The screen locks 150 ms after the request instead of 500 ms, unless monitors
  are being plugged or unplugged.
- The lock screen stays lit for 30 s before blanking, instead of 5 s.
- Text on the lock screen uses a lighter tint of the theme colour, so it reads
  over bright wallpapers.
