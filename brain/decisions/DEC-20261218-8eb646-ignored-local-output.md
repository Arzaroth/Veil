# DEC-20261218-8eb646 Keep dependencies, coverage reports and release archives out of git

**Kind** Rule

**Status** active

**Who** The maintainer committed it with Claude as co-author; who chose the entries is unknown.

**When** 2026-11-05

**What** Git ignores `node_modules/`, `coverage/` and `dist/`.

**Why** Each is rebuilt locally: dependencies from the lockfile, coverage reports by the coverage script and release archives by the package script, which the release workflow publishes as GitHub release assets. The compiled `Model.mjs` is the deliberate exception (DEC-0004).

**Where** `.gitignore`

**Tests** No automated test checks the ignore list. `scripts/coverage.sh` writes to coverage/ and `scripts/package.sh` to dist/, which is where the entries come from.

**Evidence** e71d428 added node_modules/ and coverage/ with the Node test skeleton and 7c72a60 added dist/ with the release archive, both on 2026-11-05.

**Revisit** When a new tool writes generated files into the checkout.
