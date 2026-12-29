/**
 * The first-launch download, as numbers a screen shows (#1486): what each part costs, the total, the free space left
 * after, and while it runs the bytes done, the speed, the time left and what is downloading now. Plain data in, plain
 * data out: `shared/stores/media-download.store.ts` feeds it the shell's progress events, and the Lit screens draw it.
 */
import { CARD_LANGUAGES, type CardLanguage } from "../art/card-language.js";
import type { MediaPackRequest, MediaProgress } from "../platform/native-media.js";

/** Android's reason for a pack stopped on mobile data with Wi-Fi only (`MediaPacksPlugin.METERED`). */
export const METERED = "metered";
/** The reason the shell gives a pack stopped by `cancel()`: a stop the player asked for, not a failure. */
export const CANCELLED = "cancelled";
/** The reason given a planned pack that the shell's run ended without ever reporting. */
export const INTERRUPTED = "interrupted";

/**
 * The parts a player downloads, in the order they download. The What to download screen offers all but `v2Art`, the card
 * language's version 2 style pictures, which the Card art style setting offers a player who turns that style on.
 */
export type MediaPart = "cards" | "keepEnglish" | "v2Art" | "art" | "music";
export const MEDIA_PARTS: readonly MediaPart[] = ["cards", "keepEnglish", "v2Art", "art", "music"];

/** The parts the game needs before it feels whole (Quin, 2026-12-17): the splash waits for these, art and music not. */
export const BLOCKING_PARTS: readonly MediaPart[] = ["cards", "keepEnglish"];

/** Which part a pack belongs to, for a player in `lang`. Null for a pack no part asks for. */
export function partOf(pack: Pick<MediaPackRequest, "name" | "dir">, lang: CardLanguage): MediaPart | null {
  if (pack.dir.startsWith("music/")) return "music";
  // Hero, scenario and comic pictures, the same in every language. The title pictures are built in.
  if (pack.dir.startsWith("art/")) return pack.dir === "art/title" ? null : "art";
  // A language's English fill-in (`card-art-<lang>-fill`, Quin's call A, 2026-12-17): the English scans of the cards the
  // language lacks, unpacked into the English folder, so a card falls back per file. Part of that language's cards.
  const fill = /^card-art-([a-z]{2})-fill$/.exec(pack.name)?.[1];
  if (fill) return fill === lang ? "cards" : null;
  // Promo scans exist in English only: every language's cards take them.
  if (pack.dir.startsWith("assets/card-art/promos")) return "cards";
  // The V2-style pictures in the card language; another language's are no part of what this player is asked about.
  const v2 = /^assets\/card-art(?:-locales\/([a-z]{2}))?\/bundles\/cards-v2(?:\/|$)/.exec(pack.dir);
  if (v2) return (v2[1] ?? "en") === lang ? "v2Art" : null;
  const locale = /^assets\/card-art-locales\/([a-z]{2})(\/|$)/.exec(pack.dir)?.[1];
  if (locale) return locale === lang ? "cards" : null;
  if (pack.dir.startsWith("assets/card-art")) return lang === "en" ? "cards" : "keepEnglish";
  return null;
}

/**
 * What an installer used to carry for a player in `lang`, for the "why it downloads" screen's before bar: that language's
 * cards (with the English set under Spanish), the art and the music, never another language's cards, a fill-in or the
 * version 2 style pictures, which are extra.
 */
export function installerBytes(
  packs: readonly Pick<MediaPackRequest, "name" | "dir" | "size">[],
  lang: CardLanguage,
): number {
  return packs.reduce((sum, p) => {
    const part = partOf(p, lang);
    return part && part !== "v2Art" && !isEnglishFill(p.name) ? sum + p.size : sum;
  }, 0);
}

/** A language's English fill-in pack: the English scans that language lacks (`card-art-<lang>-fill`). */
export function isEnglishFill(name: string): boolean {
  return /^card-art-[a-z]{2}-fill$/.test(name);
}

/**
 * The English fill-in packs `installed` makes needless for a player in `lang`: every pack of the whole English set (the
 * Keep English part) is installed, and that set carries each file of the fill-in. Planning, Settings and the flow all
 * leave these out, so none offers or fetches the same files twice.
 */
export function coveredFills(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  installed: ReadonlySet<string>,
): Set<string> {
  const sizes = partSizes(packs, lang);
  const english = sizes.keepEnglish.packs;
  if (english.length === 0 || !english.every((pack) => installed.has(pack.name))) return new Set();
  return new Set(sizes.cards.packs.filter((pack) => isEnglishFill(pack.name)).map((pack) => pack.name));
}

/** Each part's packs and size, for `lang`. Spanish cards fall back to English per card, so they need the English set. */
export function partSizes(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
): Record<MediaPart, { readonly packs: readonly MediaPackRequest[]; readonly bytes: number }> {
  const out: Record<MediaPart, { packs: MediaPackRequest[]; bytes: number }> = {
    cards: { packs: [], bytes: 0 },
    keepEnglish: { packs: [], bytes: 0 },
    v2Art: { packs: [], bytes: 0 },
    art: { packs: [], bytes: 0 },
    music: { packs: [], bytes: 0 },
  };
  for (const pack of packs) {
    const part = partOf(pack, lang);
    if (!part) continue;
    out[part].packs.push(pack);
    out[part].bytes += pack.size;
  }
  return out;
}

/** The packs to install for the parts picked, blocking parts first so the game is whole as soon as it can be. */
export function planFor(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  picked: ReadonlySet<MediaPart>,
): MediaPackRequest[] {
  const sizes = partSizes(packs, lang);
  // The whole English set carries every file of the fill-in, so with it the fill-in would only come down twice.
  const wholeEnglish = picked.has("keepEnglish") && sizes.keepEnglish.packs.length > 0;
  return MEDIA_PARTS.filter((part) => picked.has(part))
    .flatMap((part) => sizes[part].packs)
    .filter((pack) => !(wholeEnglish && isEnglishFill(pack.name)));
}

/** The packs a download of `parts` still has to fetch: its plan, less what is installed or covered. */
export function duePacks(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  parts: ReadonlySet<MediaPart>,
  installed: ReadonlySet<string>,
): MediaPackRequest[] {
  const covered = coveredFills(packs, lang, installed);
  return planFor(packs, lang, parts).filter((p) => !installed.has(p.name) && !covered.has(p.name));
}

/**
 * The bytes each part still has to fetch with the parts in `picked`, counted as the store plans a download (`planFor`
 * less what is installed or covered): the English fill-in is left out when the English set is picked or installed. A part
 * not picked is counted as if it were turned on.
 */
export function remainingBytes(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  picked: ReadonlySet<MediaPart>,
  installed: ReadonlySet<string>,
): Record<MediaPart, number> {
  const bytes = (part: MediaPart): number =>
    duePacks(packs, lang, new Set([...picked, part]), installed)
      .filter((p) => partOf(p, lang) === part)
      .reduce((sum, p) => sum + p.size, 0);
  return {
    cards: bytes("cards"),
    keepEnglish: bytes("keepEnglish"),
    v2Art: bytes("v2Art"),
    art: bytes("art"),
    music: bytes("music"),
  };
}

export interface PackProgress {
  readonly phase: MediaProgress["phase"];
  readonly received: number;
  readonly total: number;
  readonly error?: string | null;
}

export interface DownloadSummary {
  readonly totalBytes: number;
  readonly doneBytes: number;
  /** 0 to 1. */
  readonly fraction: number;
  /** The pack downloading now, or null between packs. */
  readonly current: string | null;
  /** The first pack of the plan still to come in (the current one, or the one that is queued or tried again). */
  readonly next: string | null;
  /** Packs that failed for good, with why. */
  readonly failed: readonly { readonly name: string; readonly error: string }[];
  /** Every pack of a blocking part is done (or nothing blocking was asked for). */
  readonly blockingDone: boolean;
  /** Every pack is done or failed. */
  readonly finished: boolean;
}

/** Adds up `progress` over `plan`. A pack not heard from counts as nothing done; a done pack counts in full. */
export function summarize(
  plan: readonly MediaPackRequest[],
  progress: ReadonlyMap<string, PackProgress>,
  lang: CardLanguage,
): DownloadSummary {
  let totalBytes = 0;
  let doneBytes = 0;
  let current: string | null = null;
  let next: string | null = null;
  let blockingDone = true;
  let finished = true;
  const failed: { name: string; error: string }[] = [];
  for (const pack of plan) {
    totalBytes += pack.size;
    const p = progress.get(pack.name);
    const done = p?.phase === "done";
    doneBytes += done ? pack.size : Math.min(p?.received ?? 0, pack.size);
    if (p?.phase === "failed") failed.push({ name: pack.name, error: p.error ?? "" });
    if (!done && p?.phase !== "failed") {
      finished = false;
      next ??= pack.name;
    }
    if (!done && BLOCKING_PARTS.includes(partOf(pack, lang) ?? "music")) blockingDone = false;
    if (current === null && (p?.phase === "download" || p?.phase === "verify" || p?.phase === "unpack")) {
      current = pack.name;
    }
  }
  return {
    totalBytes,
    doneBytes,
    fraction: totalBytes > 0 ? doneBytes / totalBytes : 1,
    current,
    next,
    failed,
    blockingDone,
    finished,
  };
}

export interface PartProgress {
  readonly part: MediaPart;
  readonly packs: number;
  readonly packsDone: number;
  readonly bytes: number;
  readonly doneBytes: number;
  readonly state: "done" | "active" | "queued" | "failed";
}

/** Each part of `plan`'s progress, for the splash's per-part list. A part with no pack in the plan is left out. */
export function partProgress(
  plan: readonly MediaPackRequest[],
  progress: ReadonlyMap<string, PackProgress>,
  lang: CardLanguage,
): PartProgress[] {
  const out: PartProgress[] = [];
  for (const part of MEDIA_PARTS) {
    const packs = plan.filter((pack) => partOf(pack, lang) === part);
    if (packs.length === 0) continue;
    let packsDone = 0;
    let bytes = 0;
    let doneBytes = 0;
    let failed = false;
    let started = false;
    for (const pack of packs) {
      const p = progress.get(pack.name);
      bytes += pack.size;
      if (p?.phase === "done") {
        packsDone += 1;
        doneBytes += pack.size;
      } else doneBytes += Math.min(p?.received ?? 0, pack.size);
      if (p?.phase === "failed") failed = true;
      if (p && p.phase !== "queued") started = true;
    }
    const state = failed ? "failed" : packsDone === packs.length ? "done" : started ? "active" : "queued";
    out.push({ part, packs: packs.length, packsDone, bytes, doneBytes, state });
  }
  return out;
}

/**
 * A speed that holds still enough to read: an exponential average of bytes per second over the samples given, each
 * `{ at: ms, bytes: doneBytes }`. Null until two samples a second apart.
 */
export function smoothedSpeed(
  previous: number | null,
  last: { readonly at: number; readonly bytes: number } | null,
  now: { readonly at: number; readonly bytes: number },
): number | null {
  if (!last || now.at - last.at < 1000) return previous;
  const instant = Math.max(0, (now.bytes - last.bytes) / ((now.at - last.at) / 1000));
  return previous === null ? instant : previous * 0.7 + instant * 0.3;
}

/** Seconds left at `speed`, or null when there is no speed yet. */
export function secondsLeft(
  summary: Pick<DownloadSummary, "totalBytes" | "doneBytes">,
  speed: number | null,
): number | null {
  if (!speed || speed <= 0) return null;
  return Math.max(0, Math.ceil((summary.totalBytes - summary.doneBytes) / speed));
}

/** Box packs whose name is not its `unlock.name.<box>` key. */
const BOX_ALIASES: Readonly<Record<string, string>> = { "civil-war": "cw", promo: "promos", promos: "promos" };

/**
 * What a pack is, for "Downloading now": its part and, for card pictures, the box (`unlock.name.<box>`). A language's
 * pack (`card-art-es`) and its English fill-in (`card-art-es-fill`) are the language's cards, with no box; its version 2
 * style pictures (`card-art-v2`, `card-art-es-v2`) are a kind of their own.
 */
export function packLabel(name: string): {
  readonly kind: "cards" | "v2Art" | "art" | "music" | "other";
  readonly box: string | null;
} {
  if (name.startsWith("music-")) return { kind: "music", box: null };
  if (name.startsWith("art-")) return { kind: "art", box: null };
  const box = /^card-art-(.+)$/.exec(name)?.[1] ?? null;
  if (box !== null) {
    if (/^(?:[a-z]{2}-)?v2$/.test(box)) return { kind: "v2Art", box: null };
    if ((CARD_LANGUAGES as readonly string[]).includes(box.replace(/-fill$/, ""))) return { kind: "cards", box: null };
    return { kind: "cards", box: BOX_ALIASES[box] ?? box };
  }
  return { kind: "other", box: null };
}

/** A box id as a player can read it when no string names it: `some-box` reads "Some box". */
export function readableBox(box: string): string {
  const words = box.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Bytes as a player reads them: `684 MB`, `1.2 GB`. Decimal units, as phones and Windows' download dialogs show. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(0, Math.round(bytes / 1e6))} MB`;
}
