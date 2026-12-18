# DEC-20261218-17136b Keep settings in Veil's own config.toml

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the register in a commit co-authored by Claude. The comparison with the maintainer's other tools points to the maintainer's convention, but who proposed the move is unknown.

**When** 2026-11-09

**What** Settings live in Veil's own `~/.config/veil/config.toml` (`$XDG_CONFIG_HOME/veil/config.toml` when set), not on its `plugins[]` entry in `shell.json` where 0.1.0 kept them. Settings still found in `shell.json` are only named in a warning.

**Why** The user's other tools (TokenGauge, CodeGauge) each keep a `config.toml` of their own, the settings survive `omarchy plugin disable`, and the shell never rewrites the file.

**Where** `src/Model.mts#configPath` `src/Model.mts#parseToml` `src/Model.mts#staleShellSettings` `omarchy/arzaroth.veil/Service.qml#settingsFile` `omarchy/arzaroth.veil/Service.qml#rereadMissingConfig` `omarchy/arzaroth.veil/Service.qml#warnStaleShellSettings`

**Tests** `tests/js/toml.test.mjs` covers the TOML reader. `tests/js/settings.test.mjs` covers the config path and the warning for keys left in shell.json. No automated test loads Service.qml, so the re-read of a missing file is checked only in the live shell.

**Evidence** Unnumbered entry of the retired register, written in 7dd960c on 2026-11-09 with the move itself (e90928b), released in 0.2.0. Before that the register (f980ad6) kept settings on the `plugins[]` entry because that is where an Omarchy user already edits the shell, at the cost of losing them on disable. The [settings page](../features/settings.md) describes the keys.

**Revisit** If omarchy-shell gains per-plugin settings that survive a disable and are never rewritten by the shell.

**Alternatives** Keeping the keys on the `plugins[]` entry in `shell.json`, as 0.1.0 did.

**Consequences** The cost is a small TOML reader in `Model.mts` and a re-read of a missing file when a lock is requested or the preview opens. 4e7bade replaced an earlier 5 s retry because each reload of a missing file logged a Quickshell warning.
