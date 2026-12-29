/**
 * The installed app's first-launch media flow, as plain data (#1486): whether it shows, the one-time "why it downloads"
 * note, and the numbers the screens word (sizes, speed, time left, the pack downloading now). The Lit screens
 * (`components/media-setup/`, `views/media-setup/`) draw it; nothing here touches the page.
 */
import { cardArtStyleNow } from "../art/art-source.js";
import { CARD_LANGUAGES, type CardLanguage } from "../art/card-language.js";
import { mediaBundled, partBundled } from "../platform/media-bundled.js";
import type { MediaPackRequest } from "../platform/native-media.js";
import { olderDataAtBoot, PLAYER_KEYS } from "../platform/older-data-at-boot.js";
import {
  coveredFills,
  MEDIA_PARTS as PARTS,
  packLabel,
  partOf,
  partSizes,
  planFor,
  type MediaPart,
} from "./media-download-model.js";

/** The one record this flow keeps (`localStorage`; a device-only key, so a save-data export or sync leaves it behind). */
export const MEDIA_SETUP_KEY = "mc-media-setup";

export interface MediaSetupRecord {
  /** The player had settings or saves from an older version when the flow first ran: they see the "why" note. */
  readonly updating: boolean;
  /** The "why" note was shown; it shows once. */
  readonly whySeen: boolean;
  /** The player finished the flow once (the cards came in, or Play now): later missing packs download without it. */
  readonly finished: boolean;
  /** The parts they chose then. */
  readonly parts: readonly MediaPart[];
  /**
   * The player chose Play now before the cards were in: the download carries on at the next launches with `parts` and
   * `wifiOnly` (their original choice, so mobile data is not turned into Wi-Fi only), and `finished` is set once the
   * cards are in.
   */
  readonly playNow: boolean;
  readonly wifiOnly: boolean;
  /** Parts the player removed in Settings since: the catch-up leaves them alone even where some pack is still there. */
  readonly removed: readonly MediaPart[];
  /**
   * Parts the player was asked about: they started a download from the parts step, which shows them all, or closed the
   * Title's offer (`media-offer.ts`). Not now on the flow answers nothing. A part in none of `parts`, `removed` and this
   * one is offered there. A record from before this was kept counts as asked about all but the art (`ASKED_BEFORE`).
   */
  readonly asked: readonly MediaPart[];
  /** The checksums of packs whose wait for Wi-Fi the player knows of, so the Title does not say it again. */
  readonly waitKnown: readonly string[];
  /**
   * Set while a rerun from Settings is under way: what the record said before it (the player had finished the flow). Leaving
   * the rerun without finishing it (Not now, or a relaunch) puts that back (`endMediaRestart`); finishing it drops it.
   */
  readonly before?: MediaSetupBefore;
}

/** The fields a rerun rewinds, as they stood when it began. */
export interface MediaSetupBefore {
  readonly whySeen: boolean;
  readonly finished: boolean;
  readonly parts: readonly MediaPart[];
  readonly playNow: boolean;
  readonly wifiOnly: boolean;
  readonly asked: readonly MediaPart[];
}

/**
 * What every build with the first-launch flow has asked about. The first ones had no art part (#1612 added it), so a record
 * that does not say what was asked cannot tell art turned off from art never offered: its player is asked about it once.
 */
const ASKED_BEFORE: readonly MediaPart[] = ["cards", "keepEnglish", "music"];

/** What a record that has never heard from the player holds. */
const NOTHING_SAID: Pick<MediaSetupRecord, "removed" | "asked" | "waitKnown"> = {
  removed: [],
  asked: [],
  waitKnown: [],
};

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "length" | "key">;

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** A player updating from an older version: one who has saved settings or unlocked something. */
export function hasOlderData(storage: Pick<Storage, "length" | "key">): boolean {
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && PLAYER_KEYS.includes(key)) return true;
  }
  return false;
}

/** `past` the flow, a record that does not say what was asked was asked all but the art; before that, nothing yet. */
const askedOf = (saved: unknown, past: boolean): readonly MediaPart[] =>
  Array.isArray(saved) ? PARTS.filter((p) => saved.includes(p)) : past ? ASKED_BEFORE : [];

/**
 * The flow's record. The first read decides `updating` from what is saved before the player has touched anything (the
 * language pick writes settings), and keeps the answer, so a relaunch after "Not now" asks the same.
 */
export function readMediaSetup(storage: Storage | null = browserStorage()): MediaSetupRecord {
  if (!storage)
    return {
      updating: false,
      whySeen: true,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      ...NOTHING_SAID,
    };
  try {
    const raw = storage.getItem(MEDIA_SETUP_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as Partial<MediaSetupRecord>;
      const before = parsed.before;
      return {
        ...(before && typeof before === "object"
          ? {
              before: {
                whySeen: before.whySeen === true,
                finished: before.finished === true,
                parts: Array.isArray(before.parts) ? before.parts.filter((p) => PARTS.includes(p)) : [],
                playNow: before.playNow === true,
                wifiOnly: before.wifiOnly === true,
                asked: askedOf(before.asked, true),
              },
            }
          : {}),
        updating: parsed.updating === true,
        whySeen: parsed.whySeen === true,
        finished: parsed.finished === true,
        parts: Array.isArray(parsed.parts) ? parsed.parts.filter((p) => PARTS.includes(p)) : [],
        playNow: parsed.playNow === true,
        wifiOnly: parsed.wifiOnly === true,
        removed: Array.isArray(parsed.removed) ? parsed.removed.filter((p) => PARTS.includes(p)) : [],
        asked: askedOf(parsed.asked, parsed.finished === true || parsed.playNow === true),
        waitKnown: Array.isArray(parsed.waitKnown) ? parsed.waitKnown.filter((sha) => typeof sha === "string") : [],
      };
    }
    const first: MediaSetupRecord = {
      // The browser's own storage is read as it stood at boot (a launch's own writes, like a forced Fullscreen, are not the player's).
      updating: storage === browserStorage() ? (olderDataAtBoot() ?? hasOlderData(storage)) : hasOlderData(storage),
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      ...NOTHING_SAID,
    };
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify(first));
    return first;
  } catch {
    return {
      updating: false,
      whySeen: true,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      ...NOTHING_SAID,
    };
  }
}

let shownThisLaunch = false;

/**
 * Notes that the flow's page opened this launch, however it got there (an offer from Title, or a reload on its own
 * address): Not now then ends it for the launch, and the offer that waits for Title does not open it again.
 */
export function noteMediaSetupShown(): void {
  shownThisLaunch = true;
}

/** Whether the flow's page has opened this launch (`noteMediaSetupShown`). */
export function mediaSetupShownThisLaunch(): boolean {
  return shownThisLaunch;
}

/** Forgets `noteMediaSetupShown`, for tests. */
export function resetMediaSetupShownForTests(): void {
  shownThisLaunch = false;
}

/**
 * Whether the flow is still due for this record: the build does not carry the cards, the player has not finished it and is
 * not on a Play now. The routed page asks on entry, so a reload or restore of its address after the flow ended goes on to Title.
 */
export function mediaSetupStillDue(record: Pick<MediaSetupRecord, "finished" | "playNow">): boolean {
  return !mediaBundled() && !record.finished && !record.playNow;
}

export function markWhySeen(storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const now = readMediaSetup(storage);
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...now, whySeen: true }));
  } catch {
    // A full or blocked store: the note may show once more.
  }
}

/**
 * What the flow's end records: the parts chosen in it, and the version 2 style pictures when the player had chosen
 * them before a rerun, since the flow does not ask about them.
 */
function partsAfterFlow(parts: ReadonlySet<MediaPart>, record: MediaSetupRecord): Set<MediaPart> {
  const earlier = [...record.parts, ...(record.before?.parts ?? [])];
  return new Set([...parts, ...earlier.filter((p) => p === "v2Art" && !record.removed.includes(p))]);
}

/** Records that the flow was finished with these parts chosen: the cards came in. */
export function markSetupFinished(parts: ReadonlySet<MediaPart>, storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const record = readMediaSetup(storage);
    const { before, ...now } = record;
    const kept = partsAfterFlow(parts, record);
    storage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({
        ...now,
        finished: true,
        playNow: false,
        parts: [...kept],
        removed: now.removed.filter((p) => !kept.has(p)),
      }),
    );
    if (before) announceRestartEnd("finished");
  } catch {
    // A full or blocked store: the full flow may show once more.
  }
}

/** How a rerun ended: `abandoned` (the earlier record is back) or `finished` (the flow marked its own end). */
export type MediaRestartEnd = "abandoned" | "finished";

const restartEndListeners = new Set<(end: MediaRestartEnd) => void>();

/** Hears every end of a rerun (the launch's language watch re-checks the language the rerun may have changed). */
export function onMediaRestartEnd(listener: (end: MediaRestartEnd) => void): () => void {
  restartEndListeners.add(listener);
  return () => void restartEndListeners.delete(listener);
}

let rerunThisLaunch = false;

/**
 * Whether a rerun from Settings was started in this launch (in memory, so a reload forgets it). A record's `before` without
 * it is stale: the rerun's page was lost with the webview, and the route and the launch end it instead of opening on it.
 */
export function mediaRestartThisLaunch(): boolean {
  return rerunThisLaunch;
}

/** Forgets `mediaRestartThisLaunch`, for tests (and as a relaunch would). */
export function resetMediaRestartForTests(): void {
  rerunThisLaunch = false;
}

function announceRestartEnd(end: MediaRestartEnd): void {
  rerunThisLaunch = false;
  for (const listener of [...restartEndListeners]) listener(end);
}

/**
 * Settings' "Run first launch again": rewrites the record so the flow runs from its start (Language, the "why" note where the
 * player is updating, the parts, the download). Nothing installed is touched. `updating` and `removed` are facts about the
 * player's history, not about this run, so they stay; the rest is a fresh run's. While `finished` and `playNow` are off the
 * quiet catch-up stands aside and the flow's page opens when navigated to (`mediaSetupStillDue`); the flow marks its own end,
 * or `endMediaRestart` puts the earlier record back.
 */
export function restartMediaSetup(storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  rerunThisLaunch = true;
  try {
    const now = readMediaSetup(storage);
    // A second press keeps the first one's snapshot; a record with nothing chosen yet has nothing to go back to.
    const before: MediaSetupBefore | undefined =
      now.before ??
      (now.finished || now.playNow || now.parts.length > 0
        ? {
            whySeen: now.whySeen,
            finished: now.finished,
            parts: now.parts,
            playNow: now.playNow,
            wifiOnly: now.wifiOnly,
            asked: now.asked,
          }
        : undefined);
    const next: MediaSetupRecord = {
      ...now,
      ...(before ? { before } : {}),
      whySeen: false,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
    };
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify(next));
  } catch {
    // A full or blocked store: the flow opens on the old record, which may end it at once.
  }
}

/**
 * Ends a rerun that did not finish (Not now, a refused hand-over, or a relaunch mid-rerun): the record goes back to what
 * it was before, so the player stays a finished one (the quiet catch-up, the language watch, the parts they chose). Does
 * nothing when no rerun is under way.
 */
export function endMediaRestart(storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const { before, ...now } = readMediaSetup(storage);
    rerunThisLaunch = false;
    if (!before) return;
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...now, ...before }));
    announceRestartEnd("abandoned");
  } catch {
    // A full or blocked store: the rerun's record stays until the flow finishes.
  }
}

/**
 * Ends a rerun this launch did not start (its page was lost with a reload or a relaunch): the earlier record comes back.
 * Answers whether it ended one. A rerun started in this launch, and a record with none, are left alone.
 */
export function endStaleMediaRestart(storage: Storage | null = browserStorage()): boolean {
  if (rerunThisLaunch || !readMediaSetup(storage).before) return false;
  endMediaRestart(storage);
  return true;
}

/**
 * Keeps the record's parts in step with Settings: a part the player downloads there is wanted from now on, and one they
 * remove is left removed (the catch-up would otherwise bring it back from `parts`).
 */
export function markPartChoice(part: MediaPart, wanted: boolean, storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const now = readMediaSetup(storage);
    const others = (list: readonly MediaPart[]) => list.filter((p) => p !== part);
    const parts = wanted ? [...others(now.parts), part] : others(now.parts);
    const removed = wanted ? others(now.removed) : [...others(now.removed), part];
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...now, parts, removed }));
  } catch {
    // A full or blocked store: the catch-up may fetch the part again.
  }
}

/** Records that the player was asked about these parts, whatever they answered: the Title does not offer them again. */
export function markPartsAsked(parts: Iterable<MediaPart>, storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const now = readMediaSetup(storage);
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...now, asked: [...new Set([...now.asked, ...parts])] }));
  } catch {
    // A full or blocked store: the player may be asked once more.
  }
}

/** Records that the player knows these packs wait for Wi-Fi. Only the last wait is kept: an older one's packs are in. */
export function markWaitKnown(
  packs: readonly Pick<MediaPackRequest, "sha256">[],
  storage: Storage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    const waitKnown = packs.map((p) => p.sha256.toLowerCase());
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...readMediaSetup(storage), waitKnown }));
  } catch {
    // A full or blocked store: the Title may say it once more.
  }
}

/** The player asked for these packs without waiting: should they wait for Wi-Fi after all, the Title says so. */
export function forgetWaitKnown(
  packs: readonly Pick<MediaPackRequest, "sha256">[],
  storage: Storage | null = browserStorage(),
): void {
  const started = new Set(packs.map((p) => p.sha256.toLowerCase()));
  const { waitKnown } = readMediaSetup(storage);
  const kept = waitKnown.filter((sha256) => !started.has(sha256));
  if (kept.length < waitKnown.length)
    markWaitKnown(
      kept.map((sha256) => ({ sha256 })),
      storage,
    );
}

/**
 * The player chose to wait for Wi-Fi for a part: a Play now that allowed mobile data must not take that part along when the
 * next launch resumes it.
 */
export function markWaitForWifi(storage: Storage | null = browserStorage()): void {
  if (!storage) return;
  try {
    const now = readMediaSetup(storage);
    if (now.playNow && !now.wifiOnly) storage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ ...now, wifiOnly: true }));
  } catch {
    // A full or blocked store: the choice stays as it was.
  }
}

/**
 * Settings removed everything downloaded: the player is one who has not chosen yet, so nothing is downloaded again by
 * itself and the next launch offers the first-launch flow. Answers what puts the record back, for a removal that failed.
 */
export function forgetMediaChoices(storage: Storage | null = browserStorage()): () => void {
  if (!storage) return () => {};
  try {
    const kept = storage.getItem(MEDIA_SETUP_KEY);
    const { updating } = readMediaSetup(storage);
    const next: MediaSetupRecord = {
      updating,
      whySeen: true,
      finished: false,
      parts: [],
      playNow: false,
      wifiOnly: false,
      ...NOTHING_SAID,
    };
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify(next));
    return () => {
      try {
        if (kept !== null) storage.setItem(MEDIA_SETUP_KEY, kept);
      } catch {
        // A full or blocked store: the player is asked again.
      }
    };
  } catch {
    // A full or blocked store: the next launch downloads the parts again.
    return () => {};
  }
}

/**
 * Records that the player chose Play now with the cards still on their way: the flow is not shown again, and the
 * download resumes at the next launches with the same parts and the same Wi-Fi choice until the cards are in.
 */
export function markPlayNow(
  parts: ReadonlySet<MediaPart>,
  wifiOnly: boolean,
  storage: Storage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    const record = readMediaSetup(storage);
    const { before, ...now } = record;
    const kept = partsAfterFlow(parts, record);
    storage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({
        ...now,
        playNow: true,
        wifiOnly,
        parts: [...kept],
        removed: now.removed.filter((p) => !kept.has(p)),
      }),
    );
    if (before) announceRestartEnd("finished");
  } catch {
    // A full or blocked store: the full flow may show once more.
  }
}

/**
 * What a player who finished the flow gets without it: the packs of `lang`'s cards that are not installed at the manifest's
 * version (a new box, a repacked bundle, a language switched to), and those of any other part they still have some
 * of (a part they removed in Settings stays removed, one they added in Settings is kept current). `chosen` adds parts
 * asked for but not installed yet (what the player chose in the flow or downloaded in Settings), and `removed` takes
 * parts away again (the cards never go). The version 2 pictures are kept current wherever they are, but fetched for a new
 * card language only while their style is on (`v2Style`).
 */
export function catchUpPlan(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  installed: ReadonlySet<string>,
  installedAny: ReadonlySet<string>,
  chosen: readonly MediaPart[] = [],
  removed: readonly MediaPart[] = [],
  v2Style: boolean = cardArtStyleNow() === "v2",
): { readonly parts: ReadonlySet<MediaPart>; readonly packs: readonly MediaPackRequest[] } {
  const wanted = new Set<MediaPart>(["cards", ...chosen]);
  if (!v2Style) wanted.delete("v2Art");
  for (const part of PARTS) {
    if (packs.some((pack) => partOf(pack, lang) === part && installedAny.has(pack.name))) wanted.add(part);
  }
  for (const part of removed) if (part !== "cards") wanted.delete(part);
  // A part the build carries is never downloaded.
  for (const part of PARTS)
    if (part !== "cards" && partBundled(part, part === "keepEnglish" ? "en" : lang)) wanted.delete(part);
  return { parts: wanted, packs: planFor(packs, lang, wanted).filter((pack) => !installed.has(pack.name)) };
}

/** The cards a player in `lang` cannot play without, that are not installed yet: the flow shows while any is missing. */
export function missingCardPacks(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  installed: ReadonlySet<string>,
): MediaPackRequest[] {
  const covered = coveredFills(packs, lang, installed);
  return partSizes(packs, lang).cards.packs.filter((pack) => !installed.has(pack.name) && !covered.has(pack.name));
}

/** The parts a player picks from, in order, for `lang`: "keep English" is only for a non-English player. */
export function offeredParts(lang: CardLanguage): readonly MediaPart[] {
  const parts: readonly MediaPart[] =
    lang === "en" ? ["cards", "art", "music"] : ["cards", "keepEnglish", "art", "music"];
  // Not a part the build already carries.
  return parts.filter((part) => part === "cards" || !partBundled(part, part === "keepEnglish" ? "en" : lang));
}

/**
 * The language the flow opens on: the one the player already chose (`saved`, an explicit language setting), else the
 * device's (the first of `navigator.languages` the app has cards for) when it is one the flow offers, else `current`.
 */
export function openingLanguage(
  current: CardLanguage,
  deviceLanguages: readonly string[],
  saved?: CardLanguage,
): CardLanguage {
  if (saved) return saved;
  for (const tag of deviceLanguages) {
    const lang = tag.toLowerCase().split("-")[0] ?? "";
    const found = CARD_LANGUAGES.find((l) => l === lang);
    if (found) return found;
  }
  return current;
}

/** What is on when the parts screen opens: the cards, the art and the music; English alongside Spanish is opt-in. */
export function defaultParts(lang: CardLanguage): Set<MediaPart> {
  return new Set(offeredParts(lang).filter((part) => part !== "keepEnglish"));
}

/** Bytes in `lang`'s numbers: `684 MB`, `1.2 GB` (`1,2 GB` in Spanish). Decimal units, as phones and Windows show. */
export function bytesLabel(raw: number, lang: CardLanguage): string {
  // A pack the manifest gives no size reads as nothing rather than NaN.
  const bytes = Number.isFinite(raw) ? raw : 0;
  const locale = lang === "en" ? "en-US" : lang;
  if (bytes >= 1e9) {
    return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bytes / 1e9)} GB`;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.max(0, bytes / 1e6))} MB`;
}

/** A fraction as a percent in `lang`'s numbers ("46%", "46 %" in Spanish). */
export function percentLabel(fraction: number, lang: CardLanguage): string {
  const share = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return new Intl.NumberFormat(lang === "en" ? "en-US" : lang, { style: "percent", maximumFractionDigits: 0 }).format(
    share,
  );
}

/** Speed as `9.8 MB/s`, in `lang`'s decimal mark. */
export function speedLabel(bytesPerSecond: number, lang: CardLanguage): string {
  const locale = lang === "en" ? "en-US" : lang;
  const mb = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(
    bytesPerSecond / 1e6,
  );
  return `${mb} MB/s`;
}

/** Whole minutes left (at least 1), or null under a minute: the screen says "less than a minute". */
export function minutesLeft(seconds: number): number | null {
  return seconds < 60 ? null : Math.max(1, Math.round(seconds / 60));
}

/** What "Downloading now" names: `{ kind: "cards", box }` where the box has a name of its own, art or music. */
export function currentLabelOf(name: string | null): ReturnType<typeof packLabel> | null {
  return name === null ? null : packLabel(name);
}
