# DEC-20261218-8480bf Keep the project icon as an SVG at the root

**Kind** Rule

**Status** active

**Who** The maintainer added it without an agent co-author. The convention comes from the maintainer's shared new-repo template.

**When** 2026-11-07

**What** `icon.svg` at the repository root is the source of the project's avatar on the forges.

**Why** The shared new-repo template renders the root `icon.svg` to a PNG and sets it as the repository avatar on each Forgejo or Gitea host and as the GitHub social preview.

**Where** `icon.svg`

**Tests** No automated test or check reads `icon.svg`; it is uploaded to the hosts by hand.

**Evidence** Commit 5c96a6a on 2026-11-07, on a branch named chore/project-icons. The hosts reference of the [new-repo skill](https://github.com/Arzaroth/skills/tree/master/skills/new-repo) describes the avatar upload.

**Revisit** If the forges read an icon from the repository directly.
