export const STABILIZE_MS = 150;
export const HOTPLUG_STABILIZE_MS = 500;
export const HOTPLUG_WINDOW_MS = 2000;
export const UNLOCK_FADE_MS = 450;
export const INFO_SEPARATOR = "   ·   ";

export interface Screen {
  readonly name?: string | null;
}

export type SnapshotFiles = Record<string, string>;

export function displayName(user: string | null | undefined): string {
  const name = String(user ?? "");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function lockedForText(lockedAtMs: number | null | undefined, nowMs: number): string {
  if (!lockedAtMs || lockedAtMs <= 0) return "";
  const minutes = Math.floor((nowMs - lockedAtMs) / 60000);
  if (minutes < 1) return "";
  if (minutes < 60) return `locked ${minutes}m`;
  const rest = minutes % 60;
  return `locked ${Math.floor(minutes / 60)}h ${rest < 10 ? "0" : ""}${rest}m`;
}

export function batteryText(present: boolean, fraction: number | null | undefined, charging: boolean): string {
  if (!present) return "";
  const level = Math.round(Number(fraction ?? 0) * 100);
  return `${charging ? "󰂄 " : "󰁹 "}${level}%`;
}

export function infoText(parts: ReadonlyArray<string | null | undefined>): string {
  return parts.filter((part): part is string => !!part).join(INFO_SEPARATOR);
}

export function brandingArt(text: string | null | undefined): string {
  return String(text ?? "").replace(/\s+$/, "");
}

export function stabilizeDelayMs(nowMs: number, screensChangedAtMs: number): number {
  return nowMs - screensChangedAtMs < HOTPLUG_WINDOW_MS ? HOTPLUG_STABILIZE_MS : STABILIZE_MS;
}

export function screenNames(screens: ReadonlyArray<Screen | null | undefined> | null | undefined): string[] {
  const names: string[] = [];
  for (const screen of screens ?? []) {
    if (screen?.name) names.push(screen.name);
  }
  return names;
}

export function snapshotCommand(pluginDir: string, epoch: number, names: ReadonlyArray<string>): string[] {
  return [`${pluginDir}/bin/snapshot`, "capture", String(epoch), ...names];
}

export function parseSnapshots(text: string | null | undefined): SnapshotFiles {
  const files: SnapshotFiles = {};
  for (const line of String(text ?? "").split("\n")) {
    const parts = line.split("\t");
    const [output, path] = parts;
    if (parts.length === 2 && output && path) files[output] = path;
  }
  return files;
}

// A failed eglSwapBuffers still emits frameSwapped, but its frame callback never
// arrives, so Qt stops drawing the window two or three frames later. Only frames
// that keep coming show that the compositor took the earlier ones.
export const PRESENT_MIN_FRAMES = 5;
export const PRESENT_SPAN_MS = 1000;
export const PRESENT_CHECK_MS = 3000;
export const PRESENT_TICK_MS = 150;
export const PRESENT_CLOCK_GAP_MS = 2000;
export const PRESENT_RETRY_MS: ReadonlyArray<number> = [1000, 3000, 9000];

export type PresentationPhase = "idle" | "checking" | "retrying" | "presented" | "failed";

export interface SurfaceFrames {
  readonly name: string;
  readonly frames: number;
  readonly firstMs: number;
  readonly lastMs: number;
}

export interface Presentation {
  readonly phase: PresentationPhase;
  readonly attempt: number;
  readonly dueMs: number;
  readonly tickMs: number;
  readonly missing: ReadonlyArray<string>;
  readonly reported: boolean;
  readonly suspect: boolean;
}

export function idlePresentation(previous?: Presentation | null): Presentation {
  return { phase: "idle", attempt: 0, dueMs: 0, tickMs: 0, missing: [], reported: false, suspect: previous?.suspect ?? false };
}

function withChanges(state: Presentation, changes: Partial<Presentation>): Presentation {
  return Object.assign({}, state, changes);
}

export function beginPresentation(previous: Presentation, nowMs: number): Presentation {
  const attempt = previous.phase === "idle" ? previous.attempt + 1 : 1;
  return withChanges(previous, { phase: "checking", attempt, dueMs: nowMs + PRESENT_CHECK_MS, tickMs: nowMs, missing: [] });
}

// A blank cannot settle a check, and a verdict already reached outlives it. The
// checks already missed still count, or a short blank_after would hide a failure.
export function pausePresentation(previous: Presentation): Presentation {
  if (previous.phase !== "checking" && previous.phase !== "retrying") return previous;
  const attempt = previous.phase === "checking" ? previous.attempt - 1 : previous.attempt;
  return withChanges(previous, { phase: "idle", attempt, dueMs: 0 });
}

export function surfacePresented(surface: SurfaceFrames): boolean {
  return surface.frames >= PRESENT_MIN_FRAMES && surface.lastMs - surface.firstMs >= PRESENT_SPAN_MS;
}

export function unpresentedScreens(screens: ReadonlyArray<string>, surfaces: ReadonlyArray<SurfaceFrames>): string[] {
  return screens.filter((name) => !surfaces.some((surface) => surface.name === name && surfacePresented(surface)));
}

export function stepPresentation(
  state: Presentation,
  screens: ReadonlyArray<string>,
  surfaces: ReadonlyArray<SurfaceFrames>,
  nowMs: number,
): Presentation {
  if (state.phase !== "checking" && state.phase !== "retrying") return state;
  // Timers stand still through a suspend, so an overdue check saw no frames.
  const sinceTick = nowMs - state.tickMs;
  if (screens.length === 0 || sinceTick < 0 || sinceTick > PRESENT_CLOCK_GAP_MS) return beginPresentation(state, nowMs);
  if (state.phase === "retrying") {
    if (nowMs < state.dueMs) return withChanges(state, { tickMs: nowMs });
    return withChanges(state, { phase: "checking", attempt: state.attempt + 1, dueMs: nowMs + PRESENT_CHECK_MS, tickMs: nowMs });
  }
  const missing = unpresentedScreens(screens, surfaces);
  if (missing.length === 0) return withChanges(state, { phase: "presented", tickMs: nowMs, missing, reported: true, suspect: false });
  if (nowMs < state.dueMs) return withChanges(state, { tickMs: nowMs, missing });
  const delay = PRESENT_RETRY_MS[state.attempt - 1];
  if (delay === undefined) return withChanges(state, { phase: "failed", tickMs: nowMs, missing, reported: false, suspect: true });
  return withChanges(state, { phase: "retrying", dueMs: nowMs + delay, tickMs: nowMs, missing, reported: false, suspect: true });
}

// A stalled window swaps no frame, so one from a surface given up on is news.
export function frameReopensCheck(state: Presentation, name: string): boolean {
  return state.phase === "failed" && state.missing.indexOf(name) >= 0;
}

export function presentationEvent(before: Presentation, after: Presentation): string {
  if (before.phase === after.phase) return "";
  const checks = PRESENT_RETRY_MS.length + 1;
  const screens = after.missing.join(",");
  if (after.phase === "presented") return before.reported ? "" : `lock-presented: check=${after.attempt}/${checks}`;
  if (after.phase === "retrying") return `lock-not-presented: ${screens} check=${after.attempt}/${checks}`;
  if (after.phase === "failed") return `lock-not-presented: ${screens} gave up after ${checks} checks`;
  return "";
}

export function recoveryDue(state: Presentation, authenticatingPassword: boolean): boolean {
  return state.phase === "failed" && !authenticatingPassword;
}

// Its own unit, since the helper has to outlive the shell it stops.
export function recoveryCommand(pluginDir: string, shellPid: number): string[] {
  const environment = ["WAYLAND_DISPLAY", "HYPRLAND_INSTANCE_SIGNATURE", "OMARCHY_PATH", "XDG_RUNTIME_DIR", "PATH"];
  return [
    "systemd-run", "--user", "--quiet", "--collect", "--unit=arzaroth-veil-recover-lock",
    "--property=SuccessExitStatus=3",
    ...environment.map((name) => `--setenv=${name}`),
    `${pluginDir}/bin/recover-lock`, "restart", String(shellPid),
  ];
}

export interface ClockFormats {
  readonly time: string;
  readonly date: string;
}

type ClockPartKind = "time" | "seconds" | "date" | "text";

interface ClockPart {
  readonly kind: ClockPartKind;
  readonly text: string;
}

const CLOCK_TOKEN = /'(?:[^']|'')*'?|AP|ap|A|a|([hHmsztdMyw])\1*|[^'APahHmsztdMyw]+/g;
const CLOCK_EDGE = /^[\s,;|/·-]+|[\s,;|/·-]+$/g;

function clockPartKind(token: string): ClockPartKind {
  if (/^(AP|ap|A|a|[hHmt]+)$/.test(token)) return "time";
  if (/^[sz]+$/.test(token)) return "seconds";
  if (/^[dMyw]+$/.test(token)) return "date";
  return "text";
}

function clockParts(format: string): ClockPart[] {
  const parts: ClockPart[] = [];
  for (const token of format.match(CLOCK_TOKEN) ?? []) {
    const kind = clockPartKind(token);
    if (kind === "seconds") {
      const before = parts[parts.length - 1];
      if (before?.kind === "text" && /^[:.,]$/.test(before.text)) parts.pop();
      continue;
    }
    parts.push({ kind, text: token });
  }
  return parts;
}

function joinParts(parts: ReadonlyArray<ClockPart>, ...needs: RegExp[]): string {
  if (!needs.every((need) => parts.some((part) => part.kind !== "text" && need.test(part.text)))) return "";
  return parts.map((part) => part.text).join("").replace(CLOCK_EDGE, "");
}

const HOUR_OR_MINUTE = /^[hHm]+$/;
const DAY_OF_MONTH = /^dd?$/;
const MONTH = /^M+$/;

export function splitClockFormat(format: string | null | undefined): ClockFormats {
  const parts = clockParts(String(format ?? ""));
  const first = parts.findIndex((part) => part.kind === "time");
  if (first < 0) return { time: "", date: joinParts(parts, DAY_OF_MONTH, MONTH) };
  let last = parts.length - 1;
  while (parts[last]?.kind !== "time") last--;
  return {
    time: joinParts(parts.slice(first, last + 1), HOUR_OR_MINUTE),
    date: joinParts([...parts.slice(0, first), ...parts.slice(last + 1)], DAY_OF_MONTH, MONTH),
  };
}

export const BAR_CLOCK_ID = "omarchy.clock";
export const BAR_CLOCK_DEFAULT_FORMAT = "dddd HH:mm";
export const BAR_SECTIONS = ["left", "centerBegin", "center", "centerEnd", "right", "tray"] as const;

export function barClockFormat(shellJson: string | null | undefined): string {
  let config: unknown;
  try {
    config = JSON.parse(String(shellJson ?? ""));
  } catch (error) {
    return "";
  }
  const bar = isRecord(config) ? config["bar"] : undefined;
  const layout = isRecord(bar) ? bar["layout"] : undefined;
  if (!isRecord(layout)) return "";
  let found = false;
  for (const name of BAR_SECTIONS) {
    const section = layout[name];
    if (!Array.isArray(section)) continue;
    for (const item of section) {
      if (!isRecord(item) || item["id"] !== BAR_CLOCK_ID) continue;
      const format = item["format"];
      if (typeof format === "string" && format.trim().length > 0) return format;
      found = true;
    }
  }
  return found ? BAR_CLOCK_DEFAULT_FORMAT : "";
}

export function staleShellSettings(shellJson: string | null | undefined, pluginId: string): string {
  let config: unknown;
  try {
    config = JSON.parse(String(shellJson ?? ""));
  } catch (error) {
    return "";
  }
  const plugins = isRecord(config) ? config["plugins"] : undefined;
  const entry = Array.isArray(plugins) ? plugins.find((item) => isRecord(item) && item["id"] === pluginId) : undefined;
  const keys = isRecord(entry) ? Object.keys(entry).filter((key) => key !== "id") : [];
  if (keys.length === 0) return "";
  return `settings on ${pluginId} in shell.json are no longer read (${keys.join(", ")}); move them to ~/.config/veil/config.toml`;
}

export function isoWeek(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.ceil(((day.getTime() - yearStart) / 86400000 + 1) / 7);
}

export function withIsoWeek(format: string, date: Date): string {
  if (format.indexOf("ww") < 0) return format;
  const week = isoWeek(date);
  return format.replace(/ww/g, `${week < 10 ? "0" : ""}${week}`);
}

export function gecosName(passwdLine: string | null | undefined, user: string | null | undefined): string {
  const fields = String(passwdLine ?? "").trim().split(":");
  if (!user || fields[0] !== user) return "";
  const name = String(fields[4] ?? "").split(",")[0] ?? "";
  return name.replace(/&/g, displayName(user)).trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type TomlValue = string | number | boolean;

export interface TomlRead {
  readonly values: Record<string, TomlValue>;
  readonly problems: string[];
}

const TOML_ESCAPES: Record<string, string> = { b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", "\"": "\"", "\\": "\\" };

function tomlBasicString(body: string): string | null {
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const c = body.charAt(i);
    if (c !== "\\") {
      out += c;
      continue;
    }
    const e = body.charAt(++i);
    if (e in TOML_ESCAPES) {
      out += TOML_ESCAPES[e];
    } else if (e === "u" || e === "U") {
      const width = e === "u" ? 4 : 8;
      const hex = body.slice(i + 1, i + 1 + width);
      if (!/^[0-9A-Fa-f]+$/.test(hex) || hex.length !== width) return null;
      const code = parseInt(hex, 16);
      if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return null;
      out += String.fromCodePoint(code);
      i += width;
    } else {
      return null;
    }
  }
  return out;
}

function tomlValue(raw: string): TomlValue | undefined {
  const basic = /^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/.exec(raw);
  if (basic) return tomlBasicString(basic[1] ?? "") ?? undefined;
  const literal = /^'([^']*)'\s*(?:#.*)?$/.exec(raw);
  if (literal) return literal[1] ?? "";
  const bare = /^([^\s#]+)\s*(?:#.*)?$/.exec(raw);
  const word = bare?.[1] ?? "";
  if (word === "true") return true;
  if (word === "false") return false;
  if (/^[+-]?(?:0|[1-9](?:_?\d)*)$/.test(word)) return Number(word.replace(/_/g, ""));
  return undefined;
}

export function parseToml(text: string | null | undefined): TomlRead {
  const values: Record<string, TomlValue> = {};
  const problems: string[] = [];
  let inTable = false;
  let multiline = "";
  String(text ?? "").replace(/^﻿/, "").split(/\r\n|\r|\n/).forEach((line, index) => {
    const at = `line ${index + 1}`;
    if (multiline) {
      if (line.indexOf(multiline) >= 0) multiline = "";
      return;
    }
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) return;
    if (trimmed.startsWith("[")) {
      inTable = true;
      problems.push(`${at}: Veil has no tables; ${trimmed.slice(0, 40)} and its keys are ignored`);
      return;
    }
    const pair = /^([A-Za-z0-9_-]+)\s*=\s*(.*)$/.exec(trimmed);
    if (!pair) {
      problems.push(`${at}: not a key = value line; ignored`);
      return;
    }
    const key = pair[1] as string;
    const raw = pair[2] ?? "";
    const quotes = /^("""|''')/.exec(raw)?.[1];
    if (quotes) {
      if (raw.indexOf(quotes, 3) < 0) multiline = quotes;
      if (!inTable) problems.push(`${at}: ${key} is a multi-line string, which Veil does not read; ignored`);
      return;
    }
    if (inTable) return;
    const value = tomlValue(raw);
    if (value === undefined) problems.push(`${at}: ${key} has a value Veil cannot read; ignored`);
    else if (Object.prototype.hasOwnProperty.call(values, key)) problems.push(`${at}: ${key} is set twice; the first one is kept`);
    else values[key] = value;
  });
  return { values, problems };
}

export const BLANK_AFTER_MIN_S = 5;
export const BLANK_AFTER_MAX_S = 3600;

export interface Settings {
  displayName?: string;
  timeFormat?: string;
  dateFormat?: string;
  brandingPath?: string;
  branding?: boolean;
  blankAfter?: number;
}

export interface ResolvedSettings {
  readonly displayName: string;
  readonly timeFormat: string;
  readonly dateFormat: string;
  readonly brandingPath: string;
  readonly showBranding: boolean;
  readonly blankAfterMs: number;
}

export interface SettingsRead {
  readonly settings: Settings;
  readonly problems: string[];
}

export interface Environment {
  readonly user?: string | null;
  readonly home?: string | null;
  readonly clockFormat?: string | null;
  readonly fullName?: string | null;
}

export const DEFAULTS = {
  timeFormat: "HH:mm",
  dateFormat: "dddd d MMMM",
  brandingPath: "~/.config/omarchy/branding/about.txt",
  blankAfter: 30,
} as const;

const TEXT_KEYS = {
  display_name: "displayName",
  time_format: "timeFormat",
  date_format: "dateFormat",
  branding_path: "brandingPath",
} as const;
const KNOWN_KEYS = new Set<string>([...Object.keys(TEXT_KEYS), "branding", "blank_after"]);

export function readSettings(configText: string | null | undefined): SettingsRead {
  const { values, problems } = parseToml(configText);
  const settings: Settings = {};
  for (const key of Object.keys(values)) {
    if (!KNOWN_KEYS.has(key)) problems.push(`unknown setting "${key}" is ignored`);
  }
  for (const [key, field] of Object.entries(TEXT_KEYS)) {
    const value = values[key];
    if (value === undefined) continue;
    if (typeof value === "string" && value.trim().length > 0) settings[field] = value;
    else problems.push(`${key} must be a non-empty string; using the default`);
  }
  const branding = values["branding"];
  if (branding !== undefined) {
    if (typeof branding === "boolean") settings.branding = branding;
    else problems.push("branding must be true or false; using the default");
  }
  const blankAfter = values["blank_after"];
  if (blankAfter !== undefined) {
    if (typeof blankAfter === "number" && blankAfter >= BLANK_AFTER_MIN_S && blankAfter <= BLANK_AFTER_MAX_S) {
      settings.blankAfter = blankAfter;
    } else {
      problems.push(`blank_after must be a whole number of seconds from ${BLANK_AFTER_MIN_S} to ${BLANK_AFTER_MAX_S}; using the default`);
    }
  }
  return { settings, problems };
}

export function expandHome(path: string, home: string | null | undefined): string {
  if (!home) return path;
  if (path === "~") return home;
  return path.startsWith("~/") ? `${home}${path.slice(1)}` : path;
}

export function resolveSettings(settings: Settings | null | undefined, env: Environment): ResolvedSettings {
  const chosen = settings ?? {};
  const bar = splitClockFormat(env.clockFormat);
  return {
    displayName: chosen.displayName ?? (env.fullName || displayName(env.user)),
    timeFormat: chosen.timeFormat ?? (bar.time || DEFAULTS.timeFormat),
    dateFormat: chosen.dateFormat ?? (bar.date || DEFAULTS.dateFormat),
    brandingPath: expandHome(chosen.brandingPath ?? DEFAULTS.brandingPath, env.home),
    showBranding: chosen.branding ?? true,
    blankAfterMs: (chosen.blankAfter ?? DEFAULTS.blankAfter) * 1000,
  };
}

export function configPath(xdgConfigHome: string | null | undefined, home: string | null | undefined): string {
  return `${xdgConfigHome || `${home ?? ""}/.config`}/veil/config.toml`;
}

export function shellConfigPath(xdgConfigHome: string | null | undefined, home: string | null | undefined): string {
  return `${xdgConfigHome || `${home ?? ""}/.config`}/omarchy/shell.json`;
}
