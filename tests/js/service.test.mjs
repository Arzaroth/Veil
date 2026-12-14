import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

const qml = readFileSync(new URL("../../omarchy/arzaroth.veil/Service.qml", import.meta.url), "utf8");
const FingerprintModel = createRequire(import.meta.url)("../../omarchy/arzaroth.veil/FingerprintModel.js");

function service(state, ...names) {
  state.root = state;
  for (const name of names) {
    const start = qml.indexOf("  function " + name + "(");
    expect(start, name).toBeGreaterThan(-1);
    runInNewContext(qml.slice(start, qml.indexOf("\n  }", start) + 4), state);
  }
  return state;
}

function passwordAttempt(lockRequested = true) {
  const state = service({
    authenticatingPassword: true, lockRequested, pendingPassword: "test", enteredPassword: "test",
    failedAttempts: 0, finishUnlock: vi.fn(), runWake: vi.fn(),
    PamResult: { Success: 0 }, I18n: { t: () => ({ arg: String }), formatNumber: String },
  }, "handlePasswordFailure");
  const pam = qml.match(/PamContext \{\s*id: passwordPam[\s\S]*?\n  \}/)[0];
  for (const [, name, handler] of pam.matchAll(/(onError|onCompleted): (function[\s\S]*?\n    \})/g)) {
    state[name] = runInNewContext("(" + handler + ")", state);
  }
  return state;
}

test.each([["onCompleted", "onError"], ["onError", "onCompleted"]])("%s then %s counts one failure", (first, last) => {
  const lock = passwordAttempt();
  lock[first](1);
  lock[last](1);
  expect(lock.failedAttempts).toBe(1);
  expect(lock.runWake).toHaveBeenCalledOnce();
  expect(lock.finishUnlock).not.toHaveBeenCalled();
  expect(lock.pendingPassword).toBe("");
  expect(lock.enteredPassword).toBe("");
});

test.each(["onCompleted", "onError"])("late %s clears state after dismissal", (event) => {
  const lock = passwordAttempt(false);
  lock[event](0);
  expect(lock.pendingPassword).toBe("");
  expect(lock.authenticatingPassword).toBe(false);
  expect(lock.failedAttempts).toBe(0);
  expect(lock.finishUnlock).not.toHaveBeenCalled();
});

test("a success starts one fade and a trailing error has no effect", () => {
  const lock = passwordAttempt();
  lock.onCompleted(0);
  lock.onCompleted(0);
  lock.onError(1);
  expect(lock.finishUnlock).toHaveBeenCalledOnce();
  expect(lock.pendingPassword).toBe("");
  expect(lock.failedAttempts).toBe(0);
});

test.each(["request", "locked", "secure", "stranded", "released"])("publish the %s state", (phase) => {
  const lock = service({
    lockRequested: phase === "request", strandedLock: phase === "stranded",
    sessionLock: { locked: phase === "locked", secure: phase === "secure" },
    publishSessionLocked: vi.fn(),
  }, "currentlyLocked", "syncSessionLocked");
  lock.syncSessionLocked();
  expect(lock.publishSessionLocked).toHaveBeenCalledWith(phase !== "released");
});

test("a second IPC lock cancels the fade until a new success", () => {
  const timer = { restart() { this.running = true; }, stop() { this.running = false; } };
  const stopped = { stop: vi.fn() };
  const lock = service({
    lockRequested: true, passwordPamConfigured: true, sessionLock: { locked: true, secure: false },
    strandedLock: false, unlocking: false, unlockFadeTimer: timer, publishSessionLocked: vi.fn(),
    sessionLockStabilizeTimer: stopped, pendingSessionLockTimer: stopped, idleBlankTimer: stopped,
    resetAuthenticationState: vi.fn(), fingerprintConfigured: true, startFingerprint: vi.fn(), armBlankTimer: vi.fn(),
    noteSleepRequested: vi.fn(), runWake: vi.fn(), logEvent: vi.fn(),
  }, "currentlyLocked", "syncSessionLocked", "finishUnlock", "releaseLock", "cancelUnlock");
  const handler = qml.match(/function lock\(\): string \{([\s\S]*?)\n    \}/)[1];
  const request = runInNewContext("(function () {" + handler + "})", { root: lock });
  lock.finishUnlock();
  expect(timer.running).toBe(true);
  expect(lock.currentlyLocked()).toBe(true);
  expect(request()).toBe("ok");
  expect(timer.running).toBe(false);
  expect(lock.unlocking).toBe(false);
  expect(lock.currentlyLocked()).toBe(true);
  expect(lock.resetAuthenticationState).toHaveBeenCalledOnce();
  expect(lock.startFingerprint).toHaveBeenCalledOnce();
  lock.finishUnlock();
  expect(timer.running).toBe(true);
  expect(lock.publishSessionLocked).not.toHaveBeenCalled();
  lock.releaseLock();
  expect(lock.currentlyLocked()).toBe(false);
  expect(lock.publishSessionLocked).toHaveBeenCalledWith(false);
});

test("lid wake notices sleep before the next tick and preserves the longer countdown", () => {
  let now = 60000;
  const timer = { idleMs: 5000, resumeMs: 15000, restart: vi.fn(() => { timer.running = true; }) };
  const lock = service({
    Date: { now: () => now }, FingerprintModel, idleBlankTimer: timer,
    lockRequested: true, fingerprintPaused: true, wakeProcess: { running: false },
    fingerprintResumeTimer: { lastTickMs: 1000, interval: 1000, running: true, stop() { this.running = false; } },
    resumeFingerprint: vi.fn(), nudgeFingerprint: vi.fn(),
  }, "pausedAcrossSleep", "runWake", "armBlankTimer");
  lock.runWake();
  expect(lock.wakeProcess.running).toBe(true);
  expect(lock.fingerprintResumeTimer.running).toBe(false);
  expect(lock.fingerprintSleptWhilePaused).toBe(true);
  expect(lock.resumeFingerprint).toHaveBeenCalledOnce();
  expect(timer.interval).toBe(15000);
  now += 3000;
  lock.armBlankTimer();
  expect(timer.restart).toHaveBeenCalledOnce();
  expect(timer.armedAt).toBe(60000);
  expect(timer.interval).toBe(15000);
  timer.idleMs = 30000;
  lock.armBlankTimer();
  expect(timer.interval).toBe(30000);
  timer.idleMs = 5000;
  lock.armBlankTimer();
  expect(timer.interval).toBe(12000);
  now += 11000;
  lock.armBlankTimer();
  expect(timer.interval).toBe(5000);
});

test("only a ready desktop still can replace the per-output preload during a lock", () => {
  const screen = { name: "DP-1" };
  const lock = service({
    backgroundPath: "/wall", backgroundSignature: "sig", backgroundVersion: 4, videoBackground: false,
    backgroundService: null, lockRequested: false, readlinkProc: { running: false },
  }, "desktopStillEntry", "desktopStillPending", "lockWallpaperRequest");
  const request = () => lock.lockWallpaperRequest(screen, 800, 600);
  expect(request()).toEqual({ shared: false, version: 4, versionPrefix: "lockv", width: 800, height: 600 });
  const stillCacheEntry = vi.fn(() => null);
  lock.backgroundService = { stillCacheEntry, stillPending: () => true };
  expect(lock.desktopStillPending(screen)).toBe(true);
  lock.lockRequested = true;
  expect(lock.desktopStillPending(screen)).toBe(false);
  expect(request().shared).toBe(false);
  stillCacheEntry.mockReturnValue({ version: 0, width: 1600, height: 1200 });
  expect(request()).toEqual({ shared: true, version: 0, versionPrefix: "v", width: 1600, height: 1200 });
  expect(stillCacheEntry).toHaveBeenCalledWith(screen, "/wall", "sig");
  lock.videoBackground = true;
  expect(request().shared).toBe(false);
});

test("idle after a media key only blanks an idle lock without a pending countdown", () => {
  const state = { lockRequested: true, authenticatingPassword: false, runBlank: vi.fn() };
  const ctx = { isIdle: true, root: state, idleBlankTimer: { running: true } };
  const handler = qml.match(/onIsIdleChanged: \{([\s\S]*?)\n    \}/)[1];
  const idle = () => runInNewContext(handler, ctx);
  idle();
  ctx.idleBlankTimer.running = false;
  state.authenticatingPassword = true;
  idle();
  state.authenticatingPassword = false;
  state.lockRequested = false;
  idle();
  expect(state.runBlank).not.toHaveBeenCalled();
  state.lockRequested = true;
  idle();
  expect(state.runBlank).toHaveBeenCalledOnce();
});

test("lock wake lets the lid helper handle an unlocked session", () => {
  const root = { currentlyLocked: () => false, runWake: vi.fn() };
  const handler = qml.match(/function wake\(\): string \{([\s\S]*?)\n    \}/)[1];
  const wake = runInNewContext("(function () {" + handler + "})", { root });
  expect(wake()).toBe("unlocked");
  expect(root.runWake).not.toHaveBeenCalled();
  root.currentlyLocked = () => true;
  expect(wake()).toBe("ok");
  expect(root.runWake).toHaveBeenCalledOnce();
});
