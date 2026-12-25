# DEC-20261225-931b9b Veil update command

**Kind** Rule

**Status** active

**Who** The maintainer asked for a `veil --update` command like the ones in their other plugins. The agent chose a shell script, the link in `~/.local/bin` and running the installed copy of the installer.

**When** 2026-12-25

**What** The plugin ships `bin/veil` with `--update`, `--check-update` and `--version`, flags like TailGauge and TokenGauge have. `scripts/install.sh` copies itself into the plugin and links the command into `~/.local/bin`. `veil --update` compares versions, never downgrades, and leaves the download, the checksum and the lock swap to the installer. An install that stopped before the lock swap finished is run again even at the same version. A file at the link's path that is not Veil's is never replaced or removed.

**Why** Updating meant finding the `curl` line again. A second implementation of the download or the lock swap could drift from the one that never leaves the machine without a lock. A script keeps Veil free of compiled binaries.

**Where** `omarchy/arzaroth.veil/bin/veil` `scripts/install.sh#link_command` `scripts/install.sh#UNFINISHED`

**Tests** `tests/install/run.sh` checks the link, a file that is not Veil's, an update, a retry after a failed one, no update, a newer installed version, a tampered archive and a missing release. `tests/package/run.sh` checks that the command ships and is executable.

**Evidence** Request of 2026-12-25. TailGauge's `DEC-20261218-048cd7` makes updating a flag. The archive rule is [DEC-20261218-277225](DEC-20261218-277225-verified-release-archive.md).

**Revisit** If Omarchy updates third-party plugins itself, or if Veil should announce new releases.
