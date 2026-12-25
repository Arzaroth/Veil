import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

const qml = readFileSync(new URL("../../omarchy/arzaroth.veil/Service.qml", import.meta.url), "utf8");
const FingerprintModel = createRequire(import.meta.url)("../../omarchy/arzaroth.veil/FingerprintModel.js");

function extract(pattern) {
  const match = qml.match(pattern);
  expect(match, "Missing QML block: " + pattern).not.toBeNull();
  return match[1];
}

function service(state, ...names) {
  state.root = state;
  for (const name of names) {
    const start = qml.indexOf("  function " + name + "(");
    expect(start, name).toBeGreaterThan(-1);
    const end = qml.indexOf("\n  }", start);
    expect(end, "Closing brace of " + name).toBeGreaterThan(start);
    runInNewContext(qml.slice(start, end + 4), state);
  }
  return state;
}

function passwordAttempt(lockRequested = true) {
  const state = service({
    authenticatingPassword: true, lockRequested, pendingPassword: "test", enteredPassword: "test",
    failedAttempts: 0, finishUnlock: vi.fn(), runWake: vi.fn(),
    PamResult: { Success: 0 }, I18n: { t: () => ({ arg: String }), formatNumber: String },
  }, "handlePasswordFailure");
  const pam = extract(/(PamContext \{\s*id: passwordPam[\s\S]*?\n  \})/);
  for (const [, name, handler] of pam.matchAll(/(onError|onCompleted): (function[\s\S]*?\n    \})/g)) {
    state[name] = runInNewContext("(" + handler + ")", state);
  }
  expect(state.onError).toBeTypeOf("function");
  expect(state.onCompleted).toBeTypeOf("function");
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
    sessionLockStabilizeTimer: stopped, pendingSessionLockTimer: stopped, idleBlankTimer: stopped, forgetRecoveryProc: { running: false },
    resetAuthenticationState: vi.fn(), fingerprintConfigured: true, startFingerprint: vi.fn(), armBlankTimer: vi.fn(),
    noteSleepRequested: vi.fn(), runWake: vi.fn(), logEvent: vi.fn(),
  }, "currentlyLocked", "syncSessionLocked", "finishUnlock", "releaseLock", "cancelUnlock");
  const handler = extract(/function lock\(\): string \{([\s\S]*?)\n    \}/);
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
  expect(lock.forgetRecoveryProc.running).toBe(false);
  lock.releaseLock();
  expect(lock.forgetRecoveryProc.running).toBe(true);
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
  const state = { lockRequested: true, authenticatingPassword: false, fingerprintPaused: false, runBlank: vi.fn(), runWake: vi.fn() };
  const ctx = { isIdle: true, root: state, idleBlankTimer: { running: true } };
  const handler = extract(/onIsIdleChanged: \{([\s\S]*?)\n    \}/);
  const idle = () => runInNewContext("(function () {" + handler + "})()", ctx);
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
  ctx.isIdle = false;
  idle();
  expect(state.runWake).not.toHaveBeenCalled();
  state.fingerprintPaused = true;
  idle();
  expect(state.runWake).toHaveBeenCalledOnce();
});

test("the blank countdown leaves the blank to the idle monitor while input is active", () => {
  const handler = extract(/property double resumeUntil: 0\n    onTriggered: \{([\s\S]*?)\n    \}/);
  const root = { lockRequested: true, authenticatingPassword: false, armBlankTimer: vi.fn(), runBlank: vi.fn() };
  const context = { root, Date: { now: () => 1000 }, armedAt: 0, interval: 1000, resumeMs: 15000, lockIdleMonitor: { enabled: true, isIdle: false } };
  const fire = () => runInNewContext("(function () {" + handler + "})()", context);
  fire();
  expect(root.runBlank).not.toHaveBeenCalled();
  context.lockIdleMonitor.isIdle = true;
  fire();
  expect(root.runBlank).toHaveBeenCalledOnce();
});

test("lock wake lets the lid helper handle an unlocked session", () => {
  const root = { currentlyLocked: () => false, runWake: vi.fn() };
  const handler = extract(/function wake\(\): string \{([\s\S]*?)\n    \}/);
  const wake = runInNewContext("(function () {" + handler + "})", { root });
  expect(wake()).toBe("unlocked");
  expect(root.runWake).not.toHaveBeenCalled();
  root.currentlyLocked = () => true;
  expect(wake()).toBe("ok");
  expect(root.runWake).toHaveBeenCalledOnce();
});

test("the stranded lock stays published until the new request owns it", () => {
  const lock = service({
    sessionLock: { locked: false, secure: false }, lockRequested: false, passwordPamConfigured: true,
    publishSessionLocked: vi.fn(), logEvent: vi.fn(), unlockFadeTimer: { stop: vi.fn() },
    resetAuthenticationState: vi.fn(), captureSnapshots: vi.fn(), armBlankTimer: vi.fn(),
    queueSessionLock: vi.fn(), Qt: { callLater: vi.fn() },
    strandedLockRetryTimer: { rearm: vi.fn() }, checkStrandedLock: vi.fn(),
  }, "currentlyLocked", "syncSessionLocked", "recoverStrandedLock", "beginLock");
  let stranded = true;
  Object.defineProperty(lock, "strandedLock", {
    get: () => stranded,
    set(value) { stranded = value; lock.syncSessionLocked(); },
  });
  const recheck = extract(/onPasswordPamConfiguredChanged: \{([\s\S]*?)\n  \}/);
  runInNewContext("(function () {" + recheck + "})()", lock);
  expect(lock.checkStrandedLock).toHaveBeenCalledOnce();
  expect(lock.strandedLock).toBe(true);
  lock.recoverStrandedLock();
  expect(lock.lockRequested).toBe(true);
  expect(lock.strandedLock).toBe(false);
  expect(lock.publishSessionLocked.mock.calls).toEqual([[true]]);
});

test("relocking restarts an unresolved fingerprint enrollment probe", () => {
  const timer = { stop: vi.fn() };
  const lock = service({
    unlockFadeTimer: timer, fingerprintRecheckTimer: { running: true, stop() { this.running = false; } },
    fingerprintRetryTimer: timer, fingerprintReachTimer: timer, fingerprintResumeTimer: timer,
    fingerprintScanTimer: timer, fingerprintRejectTimer: timer,
    passwordPam: { active: false }, fingerprintPam: { active: false },
    armBlankTimer: vi.fn(), fingerprintConfigured: false, fingerprintCheckProc: { running: false },
  }, "resetAuthenticationState", "cancelUnlock", "refreshFingerprintStatus");
  lock.cancelUnlock();
  expect(lock.fingerprintRecheckTimer.running).toBe(false);
  expect(lock.fingerprintCheckProc.running).toBe(true);
});

test("a returning screen before lid wake recovers the reader and the resume deadline", () => {
  const lock = service({
    knownScreenCount: 0, realScreenCount: () => 1, lockRequested: true, FingerprintModel,
    fingerprintPaused: true, fingerprintConfigured: true, fingerprintUnreachedStreak: 3, fingerprintResumedAtMs: 0, fingerprintAuthenticating: false,
    fingerprintRetryTimer: { restart: vi.fn() }, fingerprintRetryDueMs: Date.now() + 40000,
    fingerprintResumeTimer: { running: true, interval: 1000, lastTickMs: Date.now() - 60000, stop() { this.running = false; } },
    idleBlankTimer: { idleMs: 5000, resumeMs: 15000, restart: vi.fn() }, wakeProcess: { running: false },
    nudgeFingerprint: vi.fn(), logEvent: vi.fn(), sessionLockStabilizeTimer: { running: false },
    requestSessionLock: vi.fn(), checkStrandedLock: vi.fn(), strandedLockRetryTimer: { rearm: vi.fn() },
  }, "pausedAcrossSleep", "runWake", "armBlankTimer", "resumeFingerprint", "noteFingerprintResumed");
  runInNewContext(extract(/function onScreensChanged\(\) \{([\s\S]*?)\n    \}/), lock);
  expect(lock.fingerprintPaused).toBe(false);
  expect(lock.fingerprintUnreachedStreak).toBe(0);
  expect(lock.fingerprintRetryTimer.interval).toBe(FingerprintModel.MATCH_RETRY_MS);
  expect(lock.idleBlankTimer.interval).toBe(15000);
  expect(lock.wakeProcess.running).toBe(true);
});

test("a finger on the reader scans during the lock's own attempt and holds the blank", () => {
  const present = "/net/reactivated/Fprint/Device/0: org.freedesktop.DBus.Properties.PropertiesChanged ('net.reactivated.Fprint.Device', {'finger-present': <true>}, @as [])";
  const timer = () => ({ stop: vi.fn(), restart: vi.fn() });
  const lock = service({
    FingerprintModel, lockRequested: true, fingerprintAuthenticating: false, fingerprintMonitoring: true, fingerprintPaused: true,
    fingerprintScanning: false, fingerprintRejected: false, fingerprintRejectCount: 0, fingerprintScanTimer: timer(),
    fingerprintRejectTimer: timer(), idleBlankTimer: timer(), runWake: vi.fn(() => { lock.fingerprintPaused = false; }), logEvent: vi.fn(),
  }, "applyFingerprintMonitorLine", "noteFingerprintRejected", "clearFingerprintScan", "clearFingerprintReject");
  lock.applyFingerprintMonitorLine(present);
  expect(lock.fingerprintScanning).toBe(false);
  lock.fingerprintAuthenticating = true;
  lock.applyFingerprintMonitorLine(present);
  expect(lock.fingerprintScanning).toBe(true);
  expect(lock.runWake).toHaveBeenCalledOnce();
  expect(lock.idleBlankTimer.stop).toHaveBeenCalledOnce();
  lock.noteFingerprintRejected();
  expect(lock).toMatchObject({ fingerprintScanning: false, fingerprintRejected: true, fingerprintRejectCount: 1 });
  lock.clearFingerprintReject();
  expect(lock.fingerprintRejected).toBe(false);
});

test("status adds the presentation without changing what restart-shell reads", () => {
  const handler = extract(/function status\(\): string \{([\s\S]*?)\n    \}/);
  const root = {
    currentlyLocked: () => true, lockRequested: true, pendingSessionLock: false, realScreenCount: () => 2,
    passwordPamConfigured: true, fingerprintConfigured: false, fingerprintUnavailable: false, authenticating: false,
    lastEvent: "secure=true", lastEventAt: "now",
  };
  const presentationWatch = { presentation: { phase: "failed", attempt: 4, missing: ["DP-1"] } };
  const context = { root, presentationWatch, sessionLock: { locked: true, secure: true } };
  const status = () => JSON.parse(runInNewContext("(function () {" + handler + "})()", context));
  expect(status()).toEqual({
    locked: true, requested: true, pending: false, sessionLocked: true, secure: true, realScreens: 2,
    passwordPam: true, fingerprint: false, fingerprintUnavailable: false, authenticating: false,
    lastEvent: "secure=true", lastEventAt: "now",
    presented: false, presentation: "failed", presentAttempt: 4, unpresented: ["DP-1"],
  });
  presentationWatch.presentation = { phase: "presented", attempt: 1, missing: [] };
  expect(status()).toMatchObject({ secure: true, requested: true, presented: true, unpresented: [] });
});

test("a lock after one that did not present takes no snapshot", () => {
  const lock = service({
    snapshotEpoch: 3, snapshotFiles: { "DP-1": "/old.jpg" }, snapshotProc: { running: false }, pluginDir: "/veil",
    presentationWatch: { presentation: { suspect: true } }, logEvent: vi.fn(), Quickshell: { screens: [{ name: "DP-1" }] },
    Model: { screenNames: () => ["DP-1"], snapshotCommand: () => ["snapshot"] },
  }, "captureSnapshots");
  lock.captureSnapshots();
  expect(lock.snapshotProc.running).toBe(false);
  expect(lock.snapshotFiles).toEqual({});
  expect(lock.snapshotEpoch).toBe(4);
  expect(lock.logEvent).toHaveBeenCalledOnce();
  lock.presentationWatch.presentation.suspect = false;
  lock.captureSnapshots();
  expect(lock.snapshotProc.running).toBe(true);
});

test("a lock given up on asks the helper for a new shell once at a time", () => {
  expect(extract(/(onRecoveryDueChanged: .*)/)).toBe("onRecoveryDueChanged: if (recoveryDue) startRecovery()");
  expect(extract(/recoveryDue: (.*)/)).toBe("Model.recoveryDue(presentationWatch.presentation, authenticatingPassword)");
  const lock = service({ recoverProc: { running: false }, logEvent: vi.fn() }, "startRecovery");
  lock.startRecovery();
  expect(lock.recoverProc.running).toBe(true);
  lock.startRecovery();
  expect(lock.logEvent).toHaveBeenCalledOnce();
});

test("only an unlock forgets that the shell was restarted", () => {
  expect(qml.match(/forgetRecoveryProc\.running = true/g)).toHaveLength(1);
  expect(extract(/(function releaseLock\(\) \{[\s\S]*?\n  \})/)).toContain("forgetRecoveryProc.running = true");
  expect(qml.match(/releaseLock\(\)/g)).toHaveLength(2);
  const helper = readFileSync(new URL("../../omarchy/arzaroth.veil/bin/recover-lock", import.meta.url), "utf8");
  expect(helper).not.toMatch(/unlock[-_]session|lock release|loginctl (un)?lock/);
});

test("the presentation watch never touches the lock or its authentication", () => {
  const watch = extract(/(PresentationWatch \{[\s\S]*?\n  \})/);
  expect(watch).toContain("locked: root.lockRequested && sessionLock.secure && !root.unlocking");
  expect(watch).toContain("onReported: function(event) { root.logEvent(event) }");
  const plugin = (file) => readFileSync(new URL("../../omarchy/arzaroth.veil/" + file, import.meta.url), "utf8");
  for (const file of ["PresentationWatch.qml", "FrameProbe.qml"]) {
    expect(plugin(file)).not.toMatch(/sessionLock|Pam|releaseLock|onSceneGraphError|visible\s*[:=]/);
  }
});
