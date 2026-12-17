/**
 * The installed app's first-launch media flow, as plain data (#1486): whether it shows, the one-time "why it downloads"
 * note, and the numbers the screens word (sizes, speed, time left, the pack downloading now). The Lit screens
 * (`components/media-setup/`, `views/media-setup/`) draw it; nothing here touches the page.
 */
import type { CardLanguage } from "../art/card-language.js";
import type { MediaPackRequest } from "../platform/native-media.js";
import { packLabel, partSizes, type MediaPart } from "./media-download-model.js";

/** The one record this flow keeps (`localStorage`, so the save-data export carries it with every `mc-*` entry). */
export const MEDIA_SETUP_KEY = "mc-media-setup";

export interface MediaSetupRecord {
  /** The player had settings or saves from an older version when the flow first ran: they see the "why" note. */
  readonly updating: boolean;
  /** The "why" note was shown; it shows once. */
  readonly whySeen: boolean;
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "length" | "key">;

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Keys only a player's own play writes: their settings and their unlocks. A fresh boot already writes bookkeeping keys
 * (`mc-rank-seen`, `mc-unlock-splash-seen`, `mc-achievements-seen`), so any `mc-*` entry is not proof of an older install.
 */
const PLAYER_KEYS: readonly string[] = ["mc-settings", "mc-unlocks"];

/** A player updating from an older version: one who has saved settings or unlocked something. */
export function hasOlderData(storage: Pick<Storage, "length" | "key">): boolean {
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && PLAYER_KEYS.includes(key)) return true;
  }
  return false;
}

/**
 * The flow's record. The first read decides `updating` from what is saved before the player has touched anything (the
 * language pick writes settings), and keeps the answer, so a relaunch after "Not now" asks the same.
 */
export function readMediaSetup(storage: Storage | null = browserStorage()): MediaSetupRecord {
  if (!storage) return { updating: false, whySeen: true };
  try {
    const raw = storage.getItem(MEDIA_SETUP_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as Partial<MediaSetupRecord>;
      return { updating: parsed.updating === true, whySeen: parsed.whySeen === true };
    }
    const first: MediaSetupRecord = { updating: hasOlderData(storage), whySeen: false };
    storage.setItem(MEDIA_SETUP_KEY, JSON.stringify(first));
    return first;
  } catch {
    return { updating: false, whySeen: true };
  }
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

/** The cards a player in `lang` cannot play without, that are not installed yet: the flow shows while any is missing. */
export function missingCardPacks(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  installed: ReadonlySet<string>,
): MediaPackRequest[] {
  return partSizes(packs, lang).cards.packs.filter((pack) => !installed.has(pack.name));
}

/** The parts a player picks from, in order, for `lang`: "keep English" is only for a non-English player. */
export function offeredParts(lang: CardLanguage): readonly MediaPart[] {
  return lang === "en" ? ["cards", "music"] : ["cards", "keepEnglish", "music"];
}

/** What is on when the parts screen opens: the cards and the music; English alongside Spanish is opt-in. */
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

/** What "Downloading now" names: `{ kind: "cards", box }` where the box has a name of its own, or music. */
export function currentLabelOf(name: string | null): ReturnType<typeof packLabel> | null {
  return name === null ? null : packLabel(name);
}
