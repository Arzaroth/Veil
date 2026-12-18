# DEC-20261218-8e86dd Ship a qmldir with the plugin

**Kind** Rule

**Status** active

**Who** The maintainer committed it with Claude as co-author. Who asked for the fix is not recorded beyond the commit.

**When** 2026-12-14

**What** The plugin folder carries its own `qmldir` declaring `LockView` and `Service`.

**Why** Quickshell synthesizes a qmldir for every QML directory that lacks one, and warns when that directory sits outside the shell's config root, as every plugin in ~/.config/omarchy/plugins does. Shipping our own qmldir disables the synthesis and the warning.

**Where** `omarchy/arzaroth.veil/qmldir`

**Tests** No automated test checks for the warning; it shows only in the live shell's log after `scripts/install.sh` restarts the shell.

**Evidence** Commit 5ee0825 on 2026-12-14 and its body. The [Unreleased changelog](../../CHANGELOG.md) lists the fix.

**Revisit** If Quickshell stops warning about plugin directories outside its config root.
