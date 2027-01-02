/**
 * Guided mode preferences: the guide level the player picked, whether they've seen the first-run chooser, tutorial
 * progress, which aspect lessons they've finished, which hint warnings they've silenced, and which one-time tips
 * they've already seen (docs/guided-mode.md §3.8, §5.1, §5.2, §5.4).
 *
 * Kept in `localStorage` (`mc-guide`), the same way `progression/progression.ts` keeps its unlock preferences: a
 * few bytes read once at startup. Where `localStorage` is missing or throws (Vitest, a locked-down webview), the
 * defaults hold for the session. Nothing here reaches the engine, and nothing here is wired into a scene yet
 * (that's G2b) — this module is pure data plus pure helpers.
 */
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const GUIDE_PREFS_VERSION = 2;
const PREFS_KEY = "mc-guide";

/** Full: scripted lessons and hints. Hints: warnings only, no scripted lessons. Off: neither. */
export type GuideLevel = "full" | "hints" | "off";

/** One silence toggle per hint heuristic (docs/guided-mode.md §5.2, §3.13). */
export type SilencedWarningKey = "schemeFinish" | "lethal" | "schemeClose" | "flipDanger" | "wastedPay";

export const SILENCED_WARNING_KEYS: readonly SilencedWarningKey[] = [
  "schemeFinish",
  "lethal",
  "schemeClose",
  "flipDanger",
  "wastedPay",
];

/** The newest tutorial game. An older one opens as an ordinary game: what was learned in it is in `lessonsDone`. */
export interface TutorialRun {
  readonly gameId: string;
  /** The lessons behind the player in that game, those it was started past included. */
  readonly lessonsDone: readonly string[];
  /** The player stopped the tutorial in it, or finished every lesson. */
  readonly over: boolean;
}

export interface TutorialProgress {
  /** Ids of the scripted lessons completed this far (docs/guided-mode.md §5.1's lessons). */
  readonly lessonsDone: readonly string[];
  readonly finished: boolean;
  /** Finished the first tutorial, before #1753 added lessons to it: what it covered stays credited. */
  readonly finishedFirst: boolean;
  /** What Continue resumes (`tutorial-resume.ts`). Null before the first game of this tutorial. */
  readonly run: TutorialRun | null;
}

export interface GuidePrefs {
  readonly level: GuideLevel;
  /** True once the first-run chooser has shown, whatever the player picked. It never shows again unprompted. */
  readonly chooserSeen: boolean;
  readonly tutorial: TutorialProgress;
  /** Aspect ids (§5.4) whose "Try it" lesson game has been completed. */
  readonly aspectLessonsDone: readonly string[];
  readonly silencedWarnings: readonly SilencedWarningKey[];
  /** Ids of one-time opportunistic tips already shown (§5.3). */
  readonly seenTips: readonly string[];
}

const DEFAULT_TUTORIAL_PROGRESS: TutorialProgress = {
  lessonsDone: [],
  finished: false,
  finishedFirst: false,
  run: null,
};

export const defaultGuidePrefs: GuidePrefs = {
  level: "full",
  chooserSeen: false,
  tutorial: DEFAULT_TUTORIAL_PROGRESS,
  aspectLessonsDone: [],
  silencedWarnings: [],
  seenTips: [],
};

function isGuideLevel(value: unknown): value is GuideLevel {
  return value === "full" || value === "hints" || value === "off";
}

function stringArray(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** The first tutorial's lessons. A save file added or replaced back then brought these over, but never `finished`. */
const FIRST_LESSONS = ["how-to-win", "paying-for-cards", "hero-and-alter-ego", "villain-phase", "threat-and-thwarting"];

function parseTutorialRun(value: unknown): TutorialRun | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.gameId !== "string") return null;
  return { gameId: record.gameId, lessonsDone: stringArray(record.lessonsDone), over: record.over === true };
}

function parseTutorialProgress(value: unknown, version: unknown): TutorialProgress {
  if (typeof value !== "object" || value === null) return DEFAULT_TUTORIAL_PROGRESS;
  const record = value as Record<string, unknown>;
  const lessonsDone = stringArray(record.lessonsDone);
  return {
    // Version 1 is the first tutorial's own record, until something says otherwise.
    finishedFirst:
      typeof record.finishedFirst === "boolean"
        ? record.finishedFirst
        : version === 1 && FIRST_LESSONS.every((id) => lessonsDone.includes(id)),
    lessonsDone,
    // Finishing the first tutorial isn't finishing this one.
    finished: version !== 1 && record.finished === true,
    run: parseTutorialRun(record.run),
  };
}

function parseSilencedWarnings(value: unknown): readonly SilencedWarningKey[] {
  const strings = stringArray(value);
  return SILENCED_WARNING_KEYS.filter((key) => strings.includes(key));
}

/** Tolerant of anything: a missing key, bad JSON or a wrong field type falls back to that field's default. */
export function parseGuidePrefs(raw: string | null): GuidePrefs {
  if (!raw) return defaultGuidePrefs;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaultGuidePrefs;
  }
  if (typeof data !== "object" || data === null) return defaultGuidePrefs;
  const record = data as Record<string, unknown>;
  return {
    level: isGuideLevel(record.level) ? record.level : defaultGuidePrefs.level,
    chooserSeen: typeof record.chooserSeen === "boolean" ? record.chooserSeen : defaultGuidePrefs.chooserSeen,
    tutorial: parseTutorialProgress(record.tutorial, record.version),
    aspectLessonsDone: stringArray(record.aspectLessonsDone),
    silencedWarnings: parseSilencedWarnings(record.silencedWarnings),
    seenTips: stringArray(record.seenTips),
  };
}

/** Reads `mc-guide` from `localStorage`, falling back to `defaultGuidePrefs` when it's missing, throws or is junk. */
export function loadGuidePrefs(): GuidePrefs {
  try {
    return parseGuidePrefs(globalThis.localStorage?.getItem(PREFS_KEY) ?? null);
  } catch {
    return defaultGuidePrefs;
  }
}

/** Writes `prefs` to `localStorage`. Swallows private-mode/quota errors: the choice still holds for this session. */
export function saveGuidePrefs(prefs: GuidePrefs): void {
  try {
    globalThis.localStorage?.setItem(PREFS_KEY, JSON.stringify({ version: GUIDE_PREFS_VERSION, ...prefs }));
    notifySaveDataChanged("progress");
  } catch {
    // Private mode or a full quota: the choice still holds for this session.
  }
}

/** True before the first-run chooser has shown (no `mc-guide` record, or one that never marked it seen). */
export function isFirstLaunch(prefs: GuidePrefs): boolean {
  return !prefs.chooserSeen;
}

/**
 * Sets the guide level. Switching from `off` back to `full` resets `seenTips`, so opportunistic tips (§5.3) fire
 * again the way they would for a player turning the guide on for the first time (adapted from the parked
 * prototype's `resetSeenTips`, cf134edf `teaching/teaching-prefs.ts`).
 */
export function withLevel(prefs: GuidePrefs, level: GuideLevel): GuidePrefs {
  const resetTips = prefs.level === "off" && level === "full";
  return { ...prefs, level, chooserSeen: true, seenTips: resetTips ? [] : prefs.seenTips };
}

/** Marks the first-run chooser seen without changing the level (declining the tutorial still records a choice). */
export function markChooserSeen(prefs: GuidePrefs): GuidePrefs {
  return prefs.chooserSeen ? prefs : { ...prefs, chooserSeen: true };
}

/** A tutorial game has started, past `lessonsDone`. */
export function startTutorialRun(prefs: GuidePrefs, gameId: string, lessonsDone: readonly string[]): GuidePrefs {
  return { ...prefs, tutorial: { ...prefs.tutorial, run: { gameId, lessonsDone, over: false } } };
}

/** Adds `lessonId` to the tutorial's completed lessons, and to its run if `gameId` is that game. */
export function markLessonDone(prefs: GuidePrefs, lessonId: string, gameId: string | null = null): GuidePrefs {
  const { lessonsDone, run } = prefs.tutorial;
  const withIt = (done: readonly string[]) => (done.includes(lessonId) ? done : [...done, lessonId]);
  const next = {
    lessonsDone: withIt(lessonsDone),
    run: run && run.gameId === gameId ? { ...run, lessonsDone: withIt(run.lessonsDone) } : run,
  };
  if (next.lessonsDone === lessonsDone && next.run?.lessonsDone === run?.lessonsDone) return prefs;
  return { ...prefs, tutorial: { ...prefs.tutorial, ...next } };
}

/** The guidance is over in the tutorial game `gameId`: "Stop tutorial" (§3.10), or its last lesson done. */
export function endTutorialRun(prefs: GuidePrefs, gameId: string | null): GuidePrefs {
  const { run } = prefs.tutorial;
  if (!run || run.gameId !== gameId) return prefs;
  return { ...prefs, tutorial: { ...prefs.tutorial, run: { ...run, over: true } } };
}

/** Marks the scripted tutorial finished (every lesson done). */
export function markTutorialFinished(prefs: GuidePrefs, gameId: string | null = null): GuidePrefs {
  const ended = endTutorialRun(prefs, gameId);
  return { ...ended, tutorial: { ...ended.tutorial, finished: true } };
}

/** Adds `aspectId` to the completed aspect lessons, if it isn't there already. */
export function markAspectLessonDone(prefs: GuidePrefs, aspectId: string): GuidePrefs {
  if (prefs.aspectLessonsDone.includes(aspectId)) return prefs;
  return { ...prefs, aspectLessonsDone: [...prefs.aspectLessonsDone, aspectId] };
}

/** Turns off a hint warning ("Don't warn me about this again"). */
export function silenceWarning(prefs: GuidePrefs, key: SilencedWarningKey): GuidePrefs {
  if (prefs.silencedWarnings.includes(key)) return prefs;
  return { ...prefs, silencedWarnings: [...prefs.silencedWarnings, key] };
}

/** Turns a silenced warning back on (Settings lists the silenced ones, per docs/guided-mode.md §3.5). */
export function unsilenceWarning(prefs: GuidePrefs, key: SilencedWarningKey): GuidePrefs {
  if (!prefs.silencedWarnings.includes(key)) return prefs;
  return { ...prefs, silencedWarnings: prefs.silencedWarnings.filter((k) => k !== key) };
}

/** Adds `tipId` to the seen opportunistic tips, if it isn't there already. */
export function markTipSeen(prefs: GuidePrefs, tipId: string): GuidePrefs {
  if (prefs.seenTips.includes(tipId)) return prefs;
  return { ...prefs, seenTips: [...prefs.seenTips, tipId] };
}
