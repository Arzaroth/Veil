# DEC-20261218-fa916b License Veil under MIT and ship Omarchy's notice

**Kind** Rule

**Status** active

**Who** The maintainer committed it with Claude as co-author. The upstream MIT licence is an external constraint.

**When** 2026-11-05

**What** Veil is MIT licensed. The plugin folder carries `NOTICE` with Omarchy's MIT notice for the lock screen code it is built on, and the release archive ships both.

**Why** Veil carries code from Omarchy's lock screen, used under Omarchy's MIT licence, which requires the notice to travel with the code. The reason for choosing MIT for Veil's own code is unknown; it matches the code Veil carries.

**Where** `LICENSE` `omarchy/arzaroth.veil/NOTICE` `package.json#license` `omarchy/arzaroth.veil/manifest.json#license`

**Tests** `tests/package/run.sh` checks that the licence and the plugin's notice are in the release archive.

**Evidence** Both files were added in e71d428 on 2026-11-05. The README licence section points at the notice.

**Revisit** If Veil stops carrying upstream code.
