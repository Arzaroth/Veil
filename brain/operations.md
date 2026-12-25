# Operations

## The gate

Install dependencies with `pnpm install --frozen-lockfile`. Run `mise run check`
during development and `BASE_REF=origin/master mise run gate` on committed work.
The gate combines [.repo/lint](../.repo/lint), [.repo/test](../.repo/test),
the [contract map](impact.json) and the security scan. GitHub checks new findings
on pull requests. The weekly audit checks the full history and dependency tree.
Use `mise run audit` to reproduce it locally. The gate and audit require full
Git history. In a shallow clone, run `git fetch --unshallow` first.

The gate fails if the branch has no commits beyond the comparison base.
It also fails if the branch exceeds a file limit in
[reviewers.json](../.repo/reviewers.json). See
[DEC-20261222-b59916](decisions/DEC-20261222-b59916-reviewer-file-limits.md).
On a fork, fetch the upstream target and set `BASE_REF` to that ref.
For a full scan without a branch diff, use `mise run audit`.

Before merging a reviewed head, check both CI and `OCR / baseline`. The
private reviewer compares the [workflow](../.github/workflows/baseline.yml),
[brain validator](../.repo/brain.py), [launcher](../.repo/scan),
[scanner](../.repo/security.py) and [rules](../.repo/semgrep.yml) against
independently approved Git objects and file modes. A missing status leaves the
policy unverified. For an intentional change, review the shared template and
update the private pins before publishing the branch.

The [QML check](../scripts/lint-qml.sh) uses a [Python reader](../scripts/qml_diagnostics.py)
for Qt 6 JSON diagnostics. It requires the `syntax` category on a malformed
fixture. The reader checks stderr separately and ignores echoed QML source. Set `QMLLINT` to select the binary. The
[lint tests](../tests/qml/lint.sh) cover unsupported tools, missing input,
file access errors mixed with import warnings and broken QML. Categorized
module import warnings are allowed when shell dependencies are missing.
Unreadable files and fatal tool diagnostics fail in either order. Each file runs
separately so one file’s import warning cannot excuse a failure in another.

The local gate runs Vitest once through [the coverage check](../scripts/coverage.sh).
It fails on a test failure or line coverage below 98%. CI runs the unit and
coverage jobs separately. Each CI job has a 30-minute timeout.

| CI job (`.github/workflows/ci.yml`) | What it runs |
|---|---|
| `js` | `pnpm typecheck`, `pnpm build` with no diff under `omarchy/` (the committed `Model.mjs` is fresh), `pnpm test` |
| `qml` | `qmllint` over `omarchy/**/*.qml` (allows unresolved shell imports, rejects syntax and file-open errors), then `tests/qml/run.sh` |
| `shell` | [ShellCheck](../scripts/lint-shell.sh) including the gate wrappers, `tests/snapshot/run.sh`, `tests/recover/run.sh`, `tests/install/run.sh`, `tests/package/run.sh` |
| `coverage` | `scripts/coverage.sh --check` (98% of lines over `src/**/*.mts` and the plugin's hand-written JS) |

CI runs on pull requests and on pushes to `master`, on GitHub Actions (the
mirror). A new PR revision cancels the previous CI run for that PR. Each
push to `master` runs independently. Forgejo Actions are off.

## Working on the QML

Lock services only load on a shell restart. The loop is: edit, then
`scripts/install.sh` (copies the plugin and restarts the shell), then
`omarchy-shell lock preview`, or a real lock for the snapshot and unlock fade.
Lock events are logged as `omarchy lock <time> <event>` in
`journalctl --user` (`lock-requested`, `session-locked`, `secure`, `unlocked`).

## Releasing

The `release` skill: bump `package.json` and `manifest.json`, close the
changelog section, gate the release commit, tag `vX.Y.Z`, then push to Forgejo. The mirror carries the tag to
GitHub, where `.github/workflows/release.yml` packages and publishes the
release (see [architecture/distribution.md](architecture/distribution.md)).

## Upstream

`Service.qml`, `FingerprintModel.js` and `poster.sh` track Omarchy's
`shell/plugins/lock/`. The `upstream-check` skill compares them with the
baseline in `.claude/skills/upstream-check/BASELINES.md`.

## Hosts

`origin` is Forgejo (`ssh://git@box.arzaroth.com/Arzaroth/Veil.git`); it
push-mirrors to `github.com/Arzaroth/Veil` on every commit and every 8 h. Never
push to GitHub directly. If a push does not reach GitHub, force it with
`smith api -X POST repos/Arzaroth/Veil/push_mirrors-sync`.

## Sources

- `.github/workflows/ci.yml`, `.github/workflows/release.yml`,
  `scripts/coverage.sh`, `scripts/install.sh`, `scripts/package.sh`
