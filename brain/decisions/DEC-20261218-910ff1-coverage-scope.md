# DEC-20261218-910ff1 Measure script coverage and drive the QML through a harness

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** Coverage counts `src/**/*.mts` and the plugin's hand-written JavaScript such as `FingerprintModel.js`, not the compiled `Model.mjs`. QML is not line-measured: logic moves to `src/Model.mts` so it is counted, and the QML is driven by a harness that stubs the shell's modules.

**Why** No tool measures QML lines.

**Where** `vitest.config.mjs` `scripts/coverage.sh`

**Tests** `tests/qml/run.sh` loads each harness in a plain QML runtime. `tests/qml/Check.qml` runs the steps, `tests/qml/lockview.qml` drives the view, `tests/qml/stubs/**` stand in for omarchy-shell's and Quickshell's modules, and `tests/qml/fixtures/*` are the branding art and image it loads.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05 when coverage counted `omarchy/**/*.js` and `Model.js`. The TypeScript port (cc278ca) moved the measured logic to `src/Model.mts`. TODO.md lists the same choice under Decisions. The [testing page](../architecture/testing.md) describes the harness.

**Revisit** If Qt ships QML line coverage.
