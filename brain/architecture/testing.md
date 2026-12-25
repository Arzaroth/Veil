# Testing

| Suite | What it covers | Command |
|---|---|---|
| `tests/js/*.test.mjs` | `src/Model.mts` (imported directly) and `FingerprintModel.js` (with `createRequire`); the manifest | `pnpm test` |
| `tests/js/service.test.mjs` | Service functions and signal handlers in an isolated JS context with fake PAM events, timers, lock state and wallpaper service | `pnpm test` |
| `tests/qml/lockview.qml` | The real `LockView` in a QML runtime: name, info line, branding file, reveal before and after `presented`, fade out on `unlocking`, charging icon, missing art, `branding = false` from the settings hiding art and wordmark, the full name and the bar clock formats reaching the view, shake and reset, reduced motion, wallpaper keys and decode size | `tests/qml/run.sh` |
| `tests/qml/presentation.qml` | The real `PresentationWatch` and `FrameProbe` with fake lock windows and a fake clock: a normal lock, one and every surface stalled, recovery on a retry, retries exhausted, when a new shell is due, hotplug during recovery, blank and wake; and one real window | `tests/qml/run.sh` |
| `tests/snapshot/run.sh` | `bin/snapshot` with a fake `grim`: output lines, a failed output left out, 0700/0600 modes, replace, clean, no runtime dir | `tests/snapshot/run.sh` |
| `tests/recover/run.sh` | `bin/recover-lock` with fake `omarchy-*`, `hyprctl` and `loginctl`, and real processes as launcher and shell: the windows kept hidden first, SIGKILL before the launcher stops, one restart per lock, every refusal, a failed restart tried once more, no snapshot afterwards | `tests/recover/run.sh` |
| `tests/install/run.sh` | `scripts/install.sh` with fake `omarchy-*` tools: call order, rollback, uninstall, refusals; and a release served over `file://`: piped install, `--version`, a tampered archive, a missing release; and the `veil` command: its link, `--check-update`, `--update` | `tests/install/run.sh` |
| `tests/package/run.sh` | `scripts/package.sh`: archive name, checksum, contents, no sources, executable helpers, reproducible | `tests/package/run.sh` |

## The QML harness

`tests/qml/stubs/` stands in for what the shell provides: `qs.Commons`
(`Style`, `Color`, `I18n`, `Util`, `Border`), `qs.Ui` (`BorderSurface`), `Quickshell` (`env`), `Quickshell.Io` (`FileView`, read
through XHR), `Quickshell.Services.UPower`. `Check.qml` runs a list of steps a
timer tick apart and exits with the result. `Service.qml` is not loaded: PAM
and the Wayland lock have no stub, and the auth path is upstream's.

## Coverage

`scripts/coverage.sh` runs vitest with v8 coverage over `src/**/*.mts` and the plugin's hand-written JS (the compiled `Model.mjs` is excluded);
`--check` fails under 98% of lines (`VEIL_COVERAGE_FLOOR`). QML is not
line-measured (see [DEC-20261218-910ff1](../decisions/DEC-20261218-910ff1-coverage-scope.md)).

## PR comparison

The read-only evidence job runs on relevant changes, including drafts.
The workload is **Parse 100,000 four-output snapshot lists including Node startup**.
The visual fixture is **Synthetic lock view with a fixed clock**. The report compares equal viewports and highlights changed pixels.
The driver compares the unique merge base with the PR head. The artifact keeps
the original base and head IDs and records the merge base as `measured_base`.
Each timed sample has 60 seconds before the driver stops its process group.
CI selects Node 22 from the project tool configuration.

Both revisions run with the same driver. After warm-up, eleven alternating
runs per revision give median and p95 elapsed time and peak resident memory.
Use the CI summary and the bot's `ci-comparison` artifact for investigation.
These measurements neither approve changes nor trigger OCR.

## Sources

- [Workflow](../../.github/workflows/evidence.yml), [paired measurements](../../.repo/evidence.py) and [workload](../../.repo/scenario.py)

- `tests/`, [scripts/coverage.sh](../../scripts/coverage.sh), [vitest.config.mjs](../../vitest.config.mjs)
