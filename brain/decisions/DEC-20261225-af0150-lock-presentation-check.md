# DEC-20261225-af0150 Lock presentation check

**Kind** Rule

**Status** active

**Who** The maintainer asked for detection of a lock that never draws, limited retries with backoff and a `presented` status field. The agent chose the signal, thresholds and delays.

**When** 2026-12-25

**What** A lock surface counts as presented when it swaps at least 5 frames over at least 1 s while a frame is requested every 150 ms. A check lasts 3 s. Three more follow, 1, 3 and 9 s apart, then Veil reports `failed` and stops. Blanking pauses the check. A wake or a hotplug starts one. Existing `lock status` fields keep their meaning.

**Why** `secure`, `frameSwapped` and `visible` say nothing about a surface that never draws again. After a failed swap Qt gets no frame callback and stops drawing within a few frames, so only continued frames tell the two apart. All four checks fit in 25 s, inside the default 30 s before blanking.

**Where** `src/Model.mts`, `omarchy/arzaroth.veil/PresentationWatch.qml`, `omarchy/arzaroth.veil/FrameProbe.qml`, `omarchy/arzaroth.veil/Service.qml`

**Tests** `tests/js/presentation.test.mjs`, `tests/qml/presentation.qml`, `tests/js/service.test.mjs`

**Evidence** Incident of 2026-12-24 on an NVIDIA machine. Reproduced on 2026-12-25 with Quickshell `2b4501a` and Qt 6.12.1 in a headless sway by failing `eglSwapBuffers`. Not reproduced on Hyprland, whose behaviour was read from its 0.57.2 source.

**Revisit** When Quickshell or Qt exposes presentation feedback, or Qt reports a failed swap.
