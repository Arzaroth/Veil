# DEC-20261218-2d1735 Keep FingerprintModel.js byte for byte upstream's

**Kind** Rule

**Status** active

**Who** The maintainer recorded it in the original register in a commit co-authored by Claude. Whether the maintainer or the agent proposed it is unknown.

**When** 2026-11-05

**What** `FingerprintModel.js` stays byte for byte upstream's, `module.exports` guard included.

**Why** So the upstream diff stays empty.

**Where** `omarchy/arzaroth.veil/FingerprintModel.js`

**Tests** `tests/js/fingerprint.test.mjs` loads the file through its module.exports guard and covers the retry, nudge, probe and sleep rules. No automated test compares it with upstream; the upstream-check skill does that by hand.

**Evidence** Unnumbered entry of the retired register, written in 7ff422f on 2026-11-05. The file was imported in deff04d and only moved since (d64be58). The upstream fingerprint retry model is part of the password path that AGENTS.md keeps untouched.

**Revisit** If upstream drops the guard or Veil needs to change fingerprint behaviour.
