# DEC-20261218-277225 Install releases from a verified archive

**Kind** ADR

**Status** active

**Who** The maintainer committed it with Claude as co-author; who proposed the design is unknown.

**When** 2026-11-05

**What** A release is `veil-X.Y.Z.tar.gz` with the plugin, `scripts/install.sh`, the licence, README and changelog, plus `SHA256SUMS`, built reproducibly from the commit time by `scripts/package.sh`. A `vX.Y.Z` tag publishes it after checking the tag against `package.json` and `manifest.json` and that the changelog has the section. Without a checkout, `scripts/install.sh` downloads the archive and checksums, verifies the archive before it validates, copies or enables anything, then runs the installer inside the archive.

**Why** A mismatch must leave the machine as it was, and the installer inside the archive keeps the lock handover order for releases too. It lets a user install without cloning.

**Where** `scripts/package.sh` `scripts/install.sh#install_release` `.github/workflows/release.yml` `package.json#version` `omarchy/arzaroth.veil/manifest.json#version`

**Tests** `tests/package/run.sh` checks the archive name, checksum, contents, that no sources ship, the executable helper and reproducibility. `tests/install/run.sh` serves a release over file:// and checks a piped install, a pinned version, a tampered archive and a missing release. `tests/js/manifest.test.mjs` checks that the two versions match.

**Evidence** 7c72a60, 53c0aba and e818265 on 2026-11-05, released as 0.1.0. The rule entered the project instructions in ce53a2c and now lives in AGENTS.md under "A release is checked before anything changes". Tags reach GitHub through the Forgejo mirror, per the [distribution page](../architecture/distribution.md).

**Revisit** If the archive gains a signature or Omarchy gains a plugin registry that verifies downloads.

**Alternatives** No rejected alternative is recorded. Installing from a clone with `scripts/install.sh` remains available.

**Consequences** `package.json` and `manifest.json` carry the same version, and each release needs a changelog section before the tag.
