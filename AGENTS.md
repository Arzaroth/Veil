# Veil

Veil is a lock screen plugin for Omarchy's shell (omarchy-shell, Quickshell):
Omarchy's own `omarchy.lock` with a calmer face. Your windows blur into the
wallpaper on lock, the screen shows a clock, your name, battery and your
branding art, and unlocking plays the same fade in reverse. How it works lives
in `brain/` (start at `brain/BRAIN.md`); this file holds the rules a change can
break. **The brain is load-bearing (hard rule):** a change that makes a brain
doc wrong fixes that doc in the same branch, and the code wins when they
disagree. See "The brain (knowledge base)" below.

## The password path is Omarchy's, untouched (hard rule)

Veil changes what the lock looks like, never how it decides to unlock. The two
`PamContext`s (`omarchy-lock-password`, `omarchy-lock-fingerprint`),
`submitPassword`, `respondToPasswordPrompt`, `handlePasswordFailure` and the
fingerprint retry model in `FingerprintModel.js` stay as upstream wrote them.

- `finishUnlock()` runs only on `PamResult.Success`. It does not unlock: it sets
  `unlocking` and starts `unlockFadeTimer` (`Model.UNLOCK_FADE_MS`), and
  `releaseLock()` is the old `finishUnlock` body. Every visual of the unlock
  starts after authentication has succeeded, never before.
- While `unlocking`, input is off (`inputEnabled: lockRequested && !unlocking`)
  and a second success is ignored. A lock request during the fade
  (`lock` IPC) calls `cancelUnlock()` to stop the timer and restart authentication
  on the existing lock. See `tests/js/service.test.mjs`.
- A change that touches a `PamContext`, `lockRequested`, `sessionLock.locked`
  or `beginLock`'s guards is reviewed against upstream's file first
  (`.claude/skills/upstream-check`).

## Never leave the machine without a lock

- Keep `omarchy.clonedFrom` set to `omarchy.lock` in the manifest. The shell
  uses it to assign authentication capabilities and to accept lock state from
  Veil. Publish the release in `releaseLock()` after the fade.
  `tests/js/manifest.test.mjs` and `tests/js/service.test.mjs` cover these paths.
- Enabling a clone can disable the stock lock automatically. On rollback and
  uninstall, `scripts/install.sh` must enable the stock lock before disabling
  Veil. If restoration fails, leave Veil enabled. `tests/install/run.sh`
  asserts the call order.
- The pre-lock wait (`sessionLockStabilizeTimer`) is `Model.STABILIZE_MS`
  (150 ms) on stable screens, and upstream's 500 ms
  (`Model.HOTPLUG_STABILIZE_MS`) when a monitor changed in the last
  `HOTPLUG_WINDOW_MS` or changes during the wait. Upstream added the 500 ms in
  "Delay session lock during display hotplug" (omarchy `eb3cb5225`): locking
  while outputs come and go can leave a screen without a lock surface. Do not
  shorten the hotplug path.

## A release is checked before anything changes

`scripts/install.sh` without a checkout (piped from `curl`, or `--release`,
`--version`) downloads `veil-x.y.z.tar.gz` and `SHA256SUMS` and verifies the
archive before it validates, copies or enables anything; a mismatch leaves
the machine as it was. It then runs the installer inside the archive, so the
swap order above holds for releases too. `tests/install/run.sh` serves a
release over `file://` and asserts both, including a tampered archive.
`veil --update` (`omarchy/arzaroth.veil/bin/veil`) only compares versions and
runs the installed copy of `install.sh`; never give it its own download or
lock swap. The same test covers it.
`scripts/package.sh` must keep shipping `scripts/install.sh` next to
`omarchy/arzaroth.veil/` (`tests/package/run.sh`).

## The snapshot is private and short-lived

The lock fades from a capture of each monitor taken during the pre-lock wait
(`bin/snapshot`, `grim`).

- Captures go to `$XDG_RUNTIME_DIR/arzaroth-veil/`, made with `umask 077`
  (directory 0700, files 0600). No runtime directory, no capture.
  `tests/snapshot/run.sh` checks both modes.
- The files are deleted `snapshotCleanTimer` (3 s) after the session locks and
  again when it unlocks (`dropSnapshots`). The lock surfaces keep the decoded
  image in memory for the unlock fade.
- A capture that finishes after the session locked is thrown away
  (`snapshotProc.onExited`), so a screen never jumps from the wallpaper to
  the windows halfway through the fade. That screen falls back to the
  wallpaper-only fade.

## The fade starts when the lock is on screen

`LockView.reveal` animates only once `presented` is true, which the service
binds to `sessionLock.secure`. The lock surfaces are created around 200 ms
before Hyprland shows them; a fade started at creation played mostly unseen
and read as a jump from the windows to a blurred wallpaper. The harness
(`tests/qml/lockview.qml`) asserts nothing is revealed before `presented`.

## A lock that stops drawing gets a new shell, never an unlock

`secure` does not mean the lock is visible. `PresentationWatch` checks that each
lock surface keeps drawing and reports it in the log and `lock status`
([brain/features/presentation.md](brain/features/presentation.md)).

- The watch and `FrameProbe` never touch `sessionLock` or PAM, and never hide a
  lock window: showing it again aborts the shell. `tests/js/service.test.mjs`
  checks both files.
- `frameSwapped` also fires for a failed swap. Judge a surface by frames that
  keep coming, never by one (`tests/js/presentation.test.mjs`).
- Do not handle a lock window's `sceneGraphError`. Unhandled, it aborts the
  shell and the restarted one locks again; handled, the lock stays blank.
- The existing `lock status` fields keep their meaning: `omarchy-restart-shell`
  reads `.secure` and `.requested`.
- `bin/recover-lock` checks everything before it stops the shell, sends SIGKILL
  and never SIGTERM, and stops the launcher only after the shell
  (`tests/recover/run.sh`).
- It never stops the shell before `misc:lockdead_screen_delay` is 0. Otherwise
  Hyprland shows the windows for a moment when the new shell locks.
- One restart per lock. Only `releaseLock()` clears the record, never
  `beginLock()`, or a failing driver restarts the shell forever.

## Model.mjs is generated, and committed

`src/Model.mts` is the source; `pnpm build` compiles it to
`omarchy/arzaroth.veil/Model.mjs`, which the QML imports
(`import "Model.mjs" as Model`). The compiled file is committed so a clone
installs without Node. Edit the `.mts`, rebuild, and commit both; CI's `js`
job fails when they disagree. Never edit `Model.mjs` by hand.

## QML's engine accepts ES2018, not everything TypeScript emits

`tsconfig.json` targets ES2018 so `tsc` lowers newer syntax. QML's V4 engine
rejected `catch {}` without a binding (ES2019) and object spread (`{ ...a }`,
ES2018, so `tsc` keeps it; use `Object.assign`) with a syntax error, and a
`Model.mjs` that does not parse takes the whole lock view down with it. Do not
raise the target without loading the result in `tests/qml/run.sh`, which
imports `Model.mjs` the way the shell does.

## Settings are read, never trusted

`~/.config/veil/config.toml` is the user's file, edited by hand.
`Model.parseToml` reads its flat `key = value` lines and `Model.readSettings`
keeps each key only if it has the right type and range, and returns a problem
line for everything else, which the service logs as `veil: ...`. A broken
file or a bad value never stops the lock: it falls back to the default.
`tests/js/settings.test.mjs` and `tests/js/toml.test.mjs` cover each rule.

## Lock services load on a shell restart

omarchy-shell hot-reloads plugin files, but a `service` plugin's instance only
changes on `omarchy-restart-shell`. After editing the QML, run
`scripts/install.sh` (it restarts the shell) before judging the change.
`omarchy-shell lock preview` shows the view without locking; it has no
snapshot and no unlock fade.

## The brain (knowledge base)

`brain/` describes how Veil works; keep it true. A change that makes a doc
wrong fixes the doc in the same branch, as its own `docs` layer. New feature:
a `brain/features/` doc plus its index rows. New rule a change could break: a
section here, naming the test that asserts it. Use the `brain` skill to
navigate and maintain it.

Use `mise run why -- <path-or-symbol>` before changing a rule. Record who
decided what, when, where and why in the [register](brain/decisions/README.md).
Distinguish agent defaults from user requirements. Use an ADR for architecture
or costly reversals. Follow the [brain skill](.claude/skills/brain/SKILL.md)
and use `mise run decision new <slug>` for a rule or append `--adr` for an ADR.
Keep existing IDs. List records with `mise run decision index` without editing the index.

## Conventions

- Commits: `[<branch>] type(scope): subject`, layered (mechanical, then
  behaviour, then tests and docs), each one green. End with the
  `Co-Authored-By` trailer.
- Preserve layered commits with bracketed branch subjects.
  Keep each branch within the [reviewer file limits](.repo/reviewers.json).
- `CHANGELOG.md` `[Unreleased]` gets an entry for anything a user sees, in the
  same branch.
- Install with `pnpm install --frozen-lockfile`. Use `mise run check` during
  development and `BASE_REF=origin/master mise run gate` on committed work.
  Preserve the 98% floor and the QML, shell, install and package tests.
  See [operations](brain/operations.md) for audits and environment setup.
- Maintain [contract paths](brain/impact.json) and source links. For a mapped
  change that leaves a page accurate, explain it in the commit body with
  `Brain-unchanged: brain/path.md | specific reason`.
- Use the shared `babysit-pr` skill and a topic branch for every change.
  Open a PR on the GitHub mirror and make it ready for hosted OCR.
  Coordinate shared review slots. Never land a draft or push work directly
  to master. Publish only the verified PR integration to the primary.
- Require the publisher's matching `OCR / review` report on the reviewed
  SHA. Inspect scope, exclusions and findings. Require current CI and
  `OCR / baseline` on the final head. Neither proves model review.
- The two-attempt limit covers OCR across the PR, including failures.
  A corrective push can cause an automatic CodeRabbit reaction. Respect
  its shared slot and push without asking again when delivery is authorized.
  Keep fixing verified defects after the last delta, especially High and
  Critical findings from any reviewer. Coordinate one batch per head,
  add regression evidence, run the gate and push the branch without asking
  for another review. Recheck earlier findings and the full corrective diff
  from the last reviewed SHA. Never waive required checks or approvals.
  After a confirmed final review, verify fix-only commits directly and
  report both SHAs. A missing verdict never proves exhaustion.
- Push only to Forgejo origin. Target the Arzaroth/Veil GitHub mirror for PRs.
  After CI and review, merge locally with `--no-ff` on master, then push master
  to origin and verify that the GitHub PR is marked merged.
- Use the release skill for requested releases and upstream-check for drift.
- No em-dashes in docs or commits.
