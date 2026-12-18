# DEC-0104 Keep project tools reproducible

**Kind** Rule

**Status** active

**Who** Codex inventoried existing versions. The original selectors of individual versions are unknown.

**When** 2026-12-18

**What** Compare the project tool declarations with the fleet inventory. At adoption the pins were node 22, pnpm 10.33.0, shellcheck 0.11.0. Install the JavaScript dev dependencies from the committed pnpm lockfile with --frozen-lockfile.

**Why** Projects share validators but have different build environments. Reviewing version changes explicitly keeps an incidental machine upgrade from changing the build. The reasons for individual historical versions are unknown.

**Where** `.mise.toml` `.github/workflows/release.yml` `package.json#packageManager` `package.json#devDependencies` `pnpm-lock.yaml`

**Tests** `.repo/lint` and `.github/workflows/ci.yml` run the declared tools. CI installs with --frozen-lockfile, so a lockfile out of step with `package.json` fails CI.

**Evidence** The [mise configuration](../../.mise.toml) declares tools. The lockfile dates from e71d428 and 3ce8a84 on 2026-11-05. The fleet check in the skills repository compares the declared versions without running project code.

**Revisit** When a compiler or package manager changes, update the fleet inventory and verify the project lockfiles and CI.
