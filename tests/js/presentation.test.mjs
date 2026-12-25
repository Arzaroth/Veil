import { expect, test } from "vitest";
import {
  PRESENT_CHECK_MS, PRESENT_CLOCK_GAP_MS, PRESENT_MIN_FRAMES, PRESENT_RETRY_MS, PRESENT_SPAN_MS, PRESENT_TICK_MS,
  beginPresentation, frameReopensCheck, idlePresentation, pausePresentation, presentationEvent,
  recoveryCommand, recoveryDue, stepPresentation, surfacePresented, unpresentedScreens,
} from "../../src/Model.mts";

const CHECKS = PRESENT_RETRY_MS.length + 1;
const alive = (name) => ({ name, frames: 40, firstMs: 0, lastMs: PRESENT_SPAN_MS });
const stalled = (name) => ({ name, frames: 2, firstMs: 0, lastMs: 101 });

function drive(state, screens, surfaces, fromMs, forMs) {
  const events = [];
  let now = fromMs;
  for (; now <= fromMs + forMs; now += PRESENT_TICK_MS) {
    const next = stepPresentation(state, screens, typeof surfaces === "function" ? surfaces(state) : surfaces, now);
    const event = presentationEvent(state, next);
    if (event) events.push(event);
    state = next;
  }
  return { state, events, now };
}

test.each([
  ["never drew", { frames: 0, firstMs: 0, lastMs: 0 }, false],
  ["swapped twice, then stalled", { frames: 2, firstMs: 0, lastMs: 101 }, false],
  ["two frames delivered late by a busy shell", { frames: 2, firstMs: 0, lastMs: 5000 }, false],
  ["a burst that proves nothing yet", { frames: 60, firstMs: 0, lastMs: PRESENT_SPAN_MS - 1 }, false],
  ["kept drawing", { frames: PRESENT_MIN_FRAMES, firstMs: 0, lastMs: PRESENT_SPAN_MS }, true],
])("a surface that %s", (_, frames, presented) => {
  expect(surfacePresented({ name: "DP-1", ...frames })).toBe(presented);
});

test("a screen without a surface is not presented", () => {
  expect(unpresentedScreens(["DP-1", "DP-2", "DP-3"], [alive("DP-1"), stalled("DP-2")])).toEqual(["DP-2", "DP-3"]);
});

test("a normal lock presents on the first check and is reported once", () => {
  const first = drive(beginPresentation(idlePresentation(), 0), ["DP-1"], [alive("DP-1")], 0, 300);
  expect(first.state).toMatchObject({ phase: "presented", attempt: 1, missing: [], suspect: false });
  expect(first.events).toEqual([`lock-presented: check=1/${CHECKS}`]);
  const woken = drive(beginPresentation(first.state, 60000), ["DP-1"], [alive("DP-1")], 60000, 300);
  expect(woken.state.phase).toBe("presented");
  expect(woken.events).toEqual([]);
});

test.each([
  ["one surface", [alive("DP-1"), stalled("DP-2")], ["DP-2"]],
  ["every surface", [stalled("DP-1"), stalled("DP-2")], ["DP-1", "DP-2"]],
])("%s failing runs out of checks and stops", (_, surfaces, missing) => {
  const screens = ["DP-1", "DP-2"];
  const budget = CHECKS * PRESENT_CHECK_MS + PRESENT_RETRY_MS.reduce((sum, ms) => sum + ms, 0);
  const { state, events, now } = drive(beginPresentation(idlePresentation(), 0), screens, surfaces, 0, budget + 2000);
  expect(state).toMatchObject({ phase: "failed", attempt: CHECKS, missing, suspect: true });
  expect(events).toHaveLength(CHECKS);
  expect(events[0]).toBe(`lock-not-presented: ${missing.join(",")} check=1/${CHECKS}`);
  expect(events[CHECKS - 1]).toBe(`lock-not-presented: ${missing.join(",")} gave up after ${CHECKS} checks`);
  expect(stepPresentation(state, screens, surfaces, now + 60000)).toBe(state);
});

test("checks back off", () => {
  const waits = [];
  let state = beginPresentation(idlePresentation(), 0);
  let now = 0;
  while (state.phase !== "failed") {
    const next = stepPresentation(state, ["DP-1"], [], now);
    if (next.phase === "retrying" && state.phase === "checking") waits.push(next.dueMs - now);
    state = next;
    now += PRESENT_TICK_MS;
  }
  expect(waits).toEqual([...PRESENT_RETRY_MS]);
});

test("a surface that draws again is recovered on the retry", () => {
  const surfaces = (state) => [state.attempt >= 2 ? alive("DP-1") : stalled("DP-1")];
  const { state, events } = drive(beginPresentation(idlePresentation(), 0), ["DP-1"], surfaces, 0, 6000);
  expect(state).toMatchObject({ phase: "presented", attempt: 2, suspect: false });
  expect(events).toEqual([`lock-not-presented: DP-1 check=1/${CHECKS}`, `lock-presented: check=2/${CHECKS}`]);
});

test("a hotplug during recovery starts the checks over", () => {
  const retrying = drive(beginPresentation(idlePresentation(), 0), ["DP-1"], [stalled("DP-1")], 0, 3100).state;
  expect(retrying.phase).toBe("retrying");
  expect(beginPresentation(retrying, 4000)).toMatchObject({ phase: "checking", attempt: 1, dueMs: 4000 + PRESENT_CHECK_MS });
});

test("no screen is neither presented nor failed", () => {
  const { state, events } = drive(beginPresentation(idlePresentation(), 0), [], [], 0, 60000);
  expect(state).toMatchObject({ phase: "checking", attempt: 1 });
  expect(events).toEqual([]);
});

test.each([["a suspend", PRESENT_CLOCK_GAP_MS + 1], ["a clock set back", -1]])("%s restarts the check", (_, gap) => {
  const state = beginPresentation(idlePresentation(), 10000);
  const next = stepPresentation(state, ["DP-1"], [stalled("DP-1")], 10000 + gap);
  expect(next).toMatchObject({ phase: "checking", attempt: 1, dueMs: 10000 + gap + PRESENT_CHECK_MS });
});

test("a blank keeps the verdict and the checks already missed", () => {
  const checking = beginPresentation(idlePresentation(), 0);
  expect(pausePresentation(checking)).toMatchObject({ phase: "idle", attempt: 0 });
  const retrying = drive(checking, ["DP-1"], [], 0, 3100).state;
  const paused = pausePresentation(retrying);
  expect(paused).toMatchObject({ phase: "idle", attempt: 1, suspect: true });
  expect(beginPresentation(paused, 9000).attempt).toBe(2);
  expect(stepPresentation(paused, ["DP-1"], [], 9000)).toBe(paused);
  for (const phase of ["presented", "failed"]) {
    const settled = { ...checking, phase, attempt: 3 };
    expect(pausePresentation(settled)).toBe(settled);
    expect(beginPresentation(settled, 9000).attempt).toBe(1);
  }
});

test("a failure outlives the lock until one presents", () => {
  const failed = drive(beginPresentation(idlePresentation(), 0), ["DP-1"], [], 0, 3100).state;
  const next = idlePresentation(failed);
  expect(next).toMatchObject({ phase: "idle", attempt: 0, missing: [], suspect: true });
  const { state, events } = drive(beginPresentation(next, 0), ["DP-1"], [alive("DP-1")], 0, 300);
  expect(state.suspect).toBe(false);
  expect(events).toHaveLength(1);
});

test("only a frame from a surface given up on reopens the check", () => {
  const failed = { ...idlePresentation(), phase: "failed", missing: ["DP-2"] };
  expect(frameReopensCheck(failed, "DP-2")).toBe(true);
  expect(frameReopensCheck(failed, "DP-1")).toBe(false);
  expect(frameReopensCheck({ ...failed, phase: "retrying" }, "DP-2")).toBe(false);
});

test("a new shell is due only once the checks are used up, and never under a password", () => {
  for (const phase of ["idle", "checking", "retrying", "presented"]) {
    expect(recoveryDue({ ...idlePresentation(), phase }, false)).toBe(false);
  }
  const failed = { ...idlePresentation(), phase: "failed" };
  expect(recoveryDue(failed, false)).toBe(true);
  expect(recoveryDue(failed, true)).toBe(false);
});

test("the helper runs in a unit of its own, for this shell", () => {
  const command = recoveryCommand("/veil", 4242);
  expect(command.slice(0, 2)).toEqual(["systemd-run", "--user"]);
  expect(command).toContain("--unit=arzaroth-veil-recover-lock");
  expect(command).toContain("--property=SuccessExitStatus=3");
  expect(command).toContain("--setenv=WAYLAND_DISPLAY");
  expect(command.slice(-3)).toEqual(["/veil/bin/recover-lock", "restart", "4242"]);
});
