# DEC-20261218-e85310 Keep the pre-lock snapshots private and short-lived

**Kind** Rule

**Status** active

**Who** The maintainer wrote the rule into the project instructions in a commit co-authored by Claude; who proposed it is unknown.

**When** 2026-11-05

**What** Captures go to `$XDG_RUNTIME_DIR/arzaroth-veil/`, made with `umask 077` (directory 0700, files 0600); without a runtime directory there is no capture. The files are deleted 3 s after the session locks and again on unlock. The lock surfaces keep the decoded image in memory for the unlock fade.

**Why** A capture holds whatever the windows showed before the lock. The rule names the intent, private and short-lived; no further threat model is written down.

**Where** `omarchy/arzaroth.veil/bin/snapshot#umask` `omarchy/arzaroth.veil/Service.qml#snapshotCleanTimer` `omarchy/arzaroth.veil/Service.qml#dropSnapshots`

**Tests** `tests/snapshot/run.sh` checks the 0700 and 0600 modes, the clean command and the refusal without a runtime directory. No automated test checks the cleanup timing in the service.

**Evidence** The snapshot fade landed in 21f43c2 and the rule in CLAUDE.md in 7ff422f, both on 2026-11-05. It now lives in AGENTS.md under "The snapshot is private and short-lived".

**Revisit** If the unlock fade stops needing the capture, or the runtime directory stops being private to the user.
