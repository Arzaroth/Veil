# DEC-20261219-5aab4d Release bump files

**Kind** Rule

**Status** active

**Who** The maintainer, while rolling out decision coverage.

**When** 2026-12-19

**What** A release bump edits the version in exactly two files: package.json and the Omarchy plugin manifest. The changelog is narrative and needs no record. The manifest is mapped to the architecture overview, so the release commit also says the overview is unchanged. The release commit ends with a Decision line naming this record. A file that starts carrying the version joins this record and the release skill in the same branch.

**Why** A version bump changes no rule in the files it edits, yet the decision check asks every changed file for a record or a reason. Listing the bumped files once lets the release commit explain all of them with a single Decision line naming this record, and keeps the release skill and the check reading the same list.

**Where** `package.json` `omarchy/arzaroth.veil/manifest.json` `.claude/skills/release/SKILL.md`

**Tests** `tests/js/manifest.test.mjs` fails when the two versions disagree, and `.github/workflows/release.yml` refuses a tag that differs from them. `.repo/decisions.py` refuses a release commit that edits a file missing here.

**Evidence** The release skill's bump table lists these files. A simulated bump on 2026-12-19 failed the decision check on both and the brain check on the overview.

**Revisit** If the version comes to live in a single file the others derive from at build time.
