/**
 * The installed app's Settings > Downloaded media section and the progress strip, as plain data (#1486): for each part the
 * player can have (the cards of the card language, the English cards beside another language, the art, the music) whether it is
 * installed, what it weighs, whether it can be removed now, and the words of the strip. Nothing here touches the page.
 */
import { CARD_LANGUAGES, type CardLanguage } from "../art/card-language.js";
import type { MediaPackRequest, MediaState } from "../platform/native-media.js";
import {
  coveredFills,
  MEDIA_PARTS,
  packLabel,
  partSizes,
  type DownloadSummary,
  type MediaPart,
} from "./media-download-model.js";

/** Where the all-media files are published (`.github/workflows/all-media.yml`), for the player to download by hand. */
export const ALL_MEDIA_PAGE = "https://github.com/quincarter/marvel-champions-content/releases/tag/all-media";

export interface MediaSettingsPart {
  readonly part: MediaPart | "otherCards" | "otherV2Art";
  /** For `otherCards` and `otherV2Art`: the card language whose pictures these are (installed, but not the language in use). */
  readonly language?: CardLanguage;
  /** Every pack of the part. */
  readonly packs: readonly string[];
  /** The packs of it that are on disk now, at any version (the game still uses an older one's files): Remove takes these. */
  readonly installedPacks: readonly string[];
  readonly bytes: number;
  /** Bytes of the packs not installed at the current version yet. */
  readonly missingBytes: number;
  readonly state: "installed" | "partial" | "missing";
  /** A download in progress has this part in its plan. */
  readonly downloading: boolean;
  /** The cards of the card language in use: they stay while that language is selected. */
  readonly inUse: boolean;
}

/**
 * The parts for a player in `lang`, in order: the cards of `lang`, the English cards beside another language, the
 * version 2 style pictures, the art, the music.
 * `downloading` holds the pack names of the download under way (empty when none). `installed` is the packs at the current
 * version (what needs no download); `present` is the packs on disk at any version (what can be removed), `installed` when
 * not given.
 */
export function mediaSettingsParts(
  packs: readonly MediaPackRequest[],
  lang: CardLanguage,
  installed: ReadonlySet<string>,
  downloading: ReadonlySet<string> = new Set(),
  present: ReadonlySet<string> = installed,
): MediaSettingsPart[] {
  const sizes = partSizes(packs, lang);
  // An English fill-in the installed English set already carries is not part of anything to show or download.
  const covered = coveredFills(packs, lang, installed);
  const out: MediaSettingsPart[] = [];
  for (const part of MEDIA_PARTS) {
    const group = sizes[part].packs.filter((p) => !covered.has(p.name));
    if (group.length === 0) continue;
    const installedPacks = group.filter((p) => present.has(p.name)).map((p) => p.name);
    const current = group.filter((p) => installed.has(p.name)).length;
    const missingBytes = group.filter((p) => !installed.has(p.name)).reduce((sum, p) => sum + p.size, 0);
    out.push({
      part,
      packs: group.map((p) => p.name),
      installedPacks,
      bytes: group.reduce((sum, p) => sum + p.size, 0),
      missingBytes,
      // An older version on disk is not "missing": it plays, and only an update is due.
      state: current === group.length ? "installed" : installedPacks.length === 0 ? "missing" : "partial",
      downloading: group.some((p) => downloading.has(p.name)),
      inUse: part === "cards",
    });
  }
  // The pictures of another language that are installed and not already listed (English beside Spanish is the "keep
  // English" part): a row each for its cards and its version 2 style ones, to remove them, since the language in use no
  // longer needs them.
  const listed = new Set(out.flatMap((p) => p.packs));
  for (const other of CARD_LANGUAGES) {
    if (other === lang) continue;
    const { cards, v2Art } = partSizes(packs, other);
    for (const [part, group] of [
      ["otherCards", cards],
      ["otherV2Art", v2Art],
    ] as const) {
      const here = group.packs.filter((p) => !listed.has(p.name) && present.has(p.name));
      if (here.length === 0) continue;
      const names = here.map((p) => p.name);
      for (const name of names) listed.add(name);
      out.push({
        part,
        language: other,
        packs: names,
        installedPacks: names,
        bytes: here.reduce((sum, p) => sum + p.size, 0),
        missingBytes: 0,
        state: "installed",
        downloading: names.some((name) => downloading.has(name)),
        inUse: false,
      });
    }
  }
  return out;
}

/** What the strip says is downloading: the cards until they are in, then the rest; the pack in hand wins when known. */
export function stripKind(
  summary: Pick<DownloadSummary, "current" | "next" | "blockingDone">,
): ReturnType<typeof packLabel>["kind"] {
  if (summary.current !== null) return packLabel(summary.current).kind;
  if (!summary.blockingDone) return "cards";
  return summary.next === null ? "music" : packLabel(summary.next).kind;
}

/** The box a cards pack carries (`card-art-<box>`), for the strip's second line; null for a language pack or music. */
export function stripBox(current: string | null): string | null {
  return current === null ? null : packLabel(current).box;
}

/** Unpacking holds the zip and its files at once: a download needs about this many times its size free. */
export const UNPACK_ROOM_FACTOR = 2;

/** What of `packs` is on disk already in unfinished downloads, where the shell says. */
export function partialBytes(
  packs: readonly Pick<MediaPackRequest, "sha256" | "size">[],
  state: Pick<MediaState, "partials"> | null,
): number {
  const partials = state?.partials;
  if (!partials) return 0;
  return packs.reduce((sum, p) => sum + Math.min(p.size, partials[p.sha256.toLowerCase()] ?? 0), 0);
}

/**
 * Whether `free` bytes are too few to download and unpack `download` bytes, `have` of which are on disk already
 * (`partialBytes`). A free space of 0 is short; only unknown skips the check.
 */
export function roomShort(download: number, free: number, have = 0): boolean {
  return download * UNPACK_ROOM_FACTOR - have > free;
}
