---
name: release
description: Cut a Veil release - docs sweep (CHANGELOG, README, AGENTS.md, brain/), version bump in package.json and the plugin manifest, full gate, [master] chore(release) commit, annotated vX.Y.Z tag, push to Forgejo, wait for the GitHub mirror, then watch the Release workflow publish the archive and SHA256SUMS, and install it with the curl one-liner. Use when the user says "cut a release", "release 0.2.0", "ship a version" in this repository.
---

Follow the [project skill](../../../.claude/skills/release/SKILL.md).
