# Distribution

omarchy-shell loads third-party plugins from `~/.config/omarchy/plugins/<id>/`
and refuses symlinks inside a plugin, so the plugin is copied there.

`scripts/install.sh`:

1. Checks for `omarchy-shell` and the `omarchy-plugin-*` tools.
2. Validates the manifest (`omarchy-plugin-validate`).
3. Replaces `~/.config/omarchy/plugins/arzaroth.veil` with a copy of
   `omarchy/arzaroth.veil`, and waits for the registry to report
   `clonedFrom` as `omarchy.lock`. When the stock lock is disabled and
   `cloneSourceRestores` lacks Veil, it enables the stock lock first.
   This lets the registry restore it on native disable after a legacy upgrade.
4. Enables `arzaroth.veil` and disables `omarchy.lock`. The shell can already
   have disabled the original when enabling its clone. If the disable command
   fails, the installer enables the stock lock before disabling Veil. A failed
   restore leaves Veil enabled.
5. Restarts the shell, since a lock service only loads on a restart
   (`--no-restart` skips it).

`--uninstall` enables `omarchy.lock`, disables Veil, removes the folder and
restarts.

## From a release

Without a checkout around it (piped from `curl`), or with `--release` or
`--version X.Y.Z`, the script:

1. Reads the latest tag from the GitHub API (`releases/latest`), or uses the
   given version.
2. Downloads `veil-X.Y.Z.tar.gz` and `SHA256SUMS` into a temporary folder and
   checks the archive; a mismatch stops it before anything is touched.
3. Runs `scripts/install.sh` from the extracted archive, which is a checkout
   for that purpose, then removes the folder.

`VEIL_API_URL` and `VEIL_DOWNLOAD_URL` point it elsewhere; the tests use
`file://` URLs.

## Releases

`scripts/package.sh` builds `veil-X.Y.Z.tar.gz` (the plugin, `scripts/install.sh`,
`LICENSE`, `README.md`, `CHANGELOG.md`) and `SHA256SUMS`, reproducibly from the
commit time. `.github/workflows/release.yml` runs on a `vX.Y.Z` tag: it checks
the tag against `package.json` and `manifest.json` and that `CHANGELOG.md` has
the section, runs the unit gate, packages, and publishes the GitHub release
with that section as the notes. Tags reach GitHub through the Forgejo mirror.

## Sources

- [scripts/install.sh](../../scripts/install.sh), [scripts/package.sh](../../scripts/package.sh), [.github/workflows/release.yml](../../.github/workflows/release.yml)
- [tests/install/run.sh](../../tests/install/run.sh), [tests/package/run.sh](../../tests/package/run.sh)
