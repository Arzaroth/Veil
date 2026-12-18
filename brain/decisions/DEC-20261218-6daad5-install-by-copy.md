# DEC-20261218-6daad5 Install the plugin by copy

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. The comparison with the maintainer's other tools points to the maintainer's convention, but who proposed it is unknown.

**When** 2026-11-05

**What** The plugin installs by copy (`scripts/install.sh`), like TailGauge and TokenGauge, rather than `omarchy plugin add`. Releases make the copy work without a clone: the same script, fed a verified archive.

**Why** The repository root holds the docs and tests, and the plugin is a subfolder. omarchy-shell also refuses symlinks inside a plugin, so the plugin is copied.

**Where** `scripts/install.sh#PLUGIN_DIR` `scripts/install.sh#PLUGIN_SRC`

**Tests** `tests/install/run.sh` runs the installer with fake omarchy-* tools and checks the copy, the call order, rollback and uninstall.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05 with the installer (a940abf). The sentence about releases was added in ce53a2c the same day. The [distribution page](../architecture/distribution.md) describes the steps.

**Revisit** If `omarchy plugin add` can install a plugin from a subfolder of a repository.
