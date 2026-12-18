# DEC-0004 TypeScript compiled to an ES module, output committed

**Kind** ADR

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** Veil's logic is `src/Model.mts`, compiled by `tsc` to `omarchy/arzaroth.veil/Model.mjs`, which QML imports as an ECMAScript module. The compiled file is committed; CI fails if it is stale. Never edit `Model.mjs` by hand.

**Why** QML only runs JavaScript, so the choice is what produces it. Types catch bad input once settings come from a file the user edits. Committing the output keeps the install a plain copy with no Node on the machine.

**Where** `src/Model.mts` `omarchy/arzaroth.veil/Model.mjs` `tsconfig.json#outDir` `package.json#build`

**Tests** `.repo/lint` recompiles into a temporary folder and diffs the result against the committed Model.mjs. `.github/workflows/ci.yml` rebuilds and fails on a stale Model.mjs. `tests/js/model.test.mjs` imports `src/Model.mts` directly and covers its functions.

**Evidence** Listed as 0004 in the retired register, written in fb26487 on 2026-11-05. The toolchain is 3ce8a84, the port cc278ca and the stale check 9329d55, all on the same day.

**Revisit** If Quickshell ships a supported way to load compiled plugins safely across Qt updates, or the install starts needing Node for another reason.

**Alternatives** Plain JS without types was rejected. A C++ QML plugin was rejected: built against the exact Qt that Quickshell runs, a mismatch after an update means no lock service. A Rust binary called per refresh was rejected: a process launch inside the lock path. Building at install time was rejected: Node becomes a runtime requirement of a lock screen.

**Consequences** Edit the `.mts`, rebuild with `pnpm build`, and commit both files in the same change.
