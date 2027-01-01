/**
 * Card pictures of installed custom packs (docs/custom-content-packs.md §7.4).
 *
 * A custom card (`x.<pack>.…`) has no scan under `assets/card-art/`: its picture is a file in the pack,
 * `cards/<lang>/<code>.webp`, held in the `PackStore` and served as a same-origin `blob:` URL (WebGL takes no
 * cross-origin texture). `art-source.ts`'s `artFor` asks `packArtFor` for it. The answer is synchronous, so the URL is
 * resolved ahead of the ask: the first ask for a picture returns null (the card draws its generated frame, the
 * designed fallback for a missing scan), starts the store read, and announces an art change when the URL is in, so the
 * screens redraw and ask again. The texture key is `art:pack:<id>@<version>/<path>`: versioned, so an updated pack
 * never draws the old version's texture, and a different language is a different path, hence a different key.
 *
 * `CardArt` calls `releasePackArt` when it evicts a texture: the blob URL is revoked through the store's own API and
 * forgotten here, and the next ask for that picture (the usual thing after an eviction) resolves it afresh.
 *
 * No store import: the store is handed in (`setPackArt`), so this module is Vitest-testable without IndexedDB, and
 * `card-art.ts` can import it without pulling the pack code into the board.
 */
import {
  houseRuleMayRebuild,
  houseRulePrintings,
  packIdOfCardCode,
  parsePackCardImagePath,
  resolvePackCardImage,
  type PackLanguages,
  type PackManifest,
  type PackTraitAddition,
} from "@mc/content";
import { CARDS_BY_ID } from "../content/pool.js";
import { announceArtChange } from "../language-change.js";
import type { HouseRuleFace } from "./house-rule-art.js";
import { setHouseRuleFaceSource, setPackArtResolver, type ArtSource } from "./art-source.js";

/** The part of the pack store this module reads: a file's `blob:` URL, and revoking it. */
export interface PackArtStore {
  objectUrl(id: string, path: string): Promise<string | undefined>;
  revoke(id: string, path?: string): void;
  /** Forgets the cached URL for one file without revoking it and returns it, so the next read makes a fresh one. */
  detach?(id: string, path: string): string | undefined;
}

interface PackArtPack {
  readonly id: string;
  readonly version: string;
  readonly languages: PackLanguages | undefined;
  readonly files: ReadonlySet<string>;
  /** The manifest's full-bleed pictures, by role then card code. */
  readonly pictures: PackManifest["pictures"];
  /** The manifest's credit line per picture, by role then card code. */
  readonly pictureCredits?: PackManifest["pictureCredits"];
  /** The pack campaigns' story comic pages (`story.comic`) and earned pictures (`art.extras`), read ahead like the pictures (#1227). */
  readonly storyPages?: readonly string[];
  /** The pack campaigns' own covers (`art.cover`), read ahead like the pictures. */
  readonly campaignCovers?: readonly string[];
  /** A `house-rule` pack's rule: its pictures are rebuilt official faces (docs/custom-content-packs.md §11.11). */
  readonly houseRule: PackManifest["houseRule"];
  /** The catalog zip checksum the install was verified against, when the store recorded it (issue #840). */
  readonly zipSha256?: string | undefined;
}

let packs: ReadonlyMap<string, PackArtPack> = new Map();
let store: PackArtStore | undefined;
/** Resolved blob URLs by texture key. */
const urls = new Map<string, string>();
/** Which pack file a texture key names, so an eviction can revoke exactly that file. */
const fileOfKey = new Map<string, { readonly id: string; readonly path: string }>();
/** Keys whose URL is being read from the store. */
const resolving = new Set<string>();
/**
 * Role pictures whose last read from the store found no file or failed, with their failure count: `packHasPicture`
 * stops vouching for them (#1215) and an ask does not re-read them; timed re-reads and the next `setPackArt` do,
 * and a read that succeeds takes the key off.
 */
const unreadable = new Map<string, number>();
/**
 * A failed role picture (or card face, `failedFaces`) is read again on its own after these delays (ms), then every
 * minute while its pack is loaded.
 */
const UNREADABLE_RETRY_MS = [2_000, 10_000, 60_000] as const;
/**
 * Card faces whose last read found no file or failed, with their failure count: `packShipsCardImage` stops vouching for
 * them, so a custom hero's Card art tile shows the pack's picture instead of waiting on a face that will not come. Unlike
 * `unreadable`, an ask still reads one again; a face `packShipsCardImage` is asked about is also re-read on a timer.
 */
const failedFaces = new Map<string, number>();
/** The failed card faces with a re-read already scheduled, so a failure from an ask does not stack another timer. */
const faceRetries = new Set<string>();
let announcedSignature = "";
let announceTimer: ReturnType<typeof setTimeout> | undefined;

/** The texture key of a pack picture. */
export function packArtKey(id: string, version: string, path: string): string {
  return `art:pack:${id}@${version}/${path}`;
}

/** Tells every screen showing art to ask again, once for a run of arrivals. */
function announceSoon(): void {
  if (announceTimer !== undefined) return;
  announceTimer = setTimeout(() => {
    announceTimer = undefined;
    announceArtChange();
  }, 80);
}

/**
 * Replaces the set of packs whose pictures can be shown: the loaded packs' manifests and the store holding their
 * files. Pictures of a pack that is gone or at another version are forgotten (the store has revoked their URLs on
 * its own install and remove). Announces an art change when a pack is there to show, so a card drawn before the packs
 * finished loading asks again.
 */
export function setPackArt(
  manifests: readonly PackManifest[],
  from: PackArtStore | undefined,
  unloaded: readonly PackManifest[] = [],
  sources: ReadonlyMap<string, string | undefined> = new Map(),
  storyPages: ReadonlyMap<string, readonly string[]> = new Map(),
  campaignCovers: ReadonlyMap<string, readonly string[]> = new Map(),
): void {
  store = from;
  const previousSize = packs.size;
  packs = new Map([
    // An installed pack that is not loaded (its game is too old, a requirement is missing) still shows its own cover in
    // the Mod Store, offline: only that one file, never a card picture.
    ...unloaded.flatMap((manifest): [string, PackArtPack][] =>
      typeof manifest.cover === "string" && manifest.files.some((file) => file.path === manifest.cover)
        ? [
            [
              manifest.id,
              {
                id: manifest.id,
                version: manifest.version,
                languages: undefined,
                files: new Set([manifest.cover]),
                pictures: undefined,
                houseRule: undefined,
              },
            ],
          ]
        : [],
    ),
    ...manifests.map((manifest): [string, PackArtPack] => [
      manifest.id,
      {
        id: manifest.id,
        version: manifest.version,
        languages: manifest.languages,
        files: new Set(manifest.files.map((file) => file.path)),
        pictures: manifest.pictures,
        pictureCredits: manifest.pictureCredits,
        houseRule: manifest.houseRule,
        zipSha256: sources.get(manifest.id),
        storyPages: storyPages.get(manifest.id) ?? [],
        campaignCovers: campaignCovers.get(manifest.id) ?? [],
      },
    ]),
  ]);
  for (const key of [...fileOfKey.keys()]) {
    const info = fileOfKey.get(key)!;
    const pack = packs.get(info.id);
    if (pack && key === packArtKey(pack.id, pack.version, info.path)) continue;
    urls.delete(key);
    fileOfKey.delete(key);
    resolving.delete(key);
    unreadable.delete(key);
    failedFaces.delete(key);
  }
  // Every picture's URL is read ahead (a blob URL is a reference, not a decode), so a screen that builds its view model
  // once, such as the table, finds it on its first ask. Only a change in what is loaded is announced.
  for (const pack of packs.values()) {
    for (const path of pack.files) if (parsePackCardImagePath(path)) ensure(pack, path, true);
    for (const byCode of Object.values(pack.pictures ?? {}))
      for (const path of Object.values(byCode)) ensure(pack, path, true);
    for (const path of pack.campaignCovers ?? []) if (pack.files.has(path)) ensure(pack, path, true);
    for (const path of pack.storyPages ?? []) if (pack.files.has(path)) ensure(pack, path, true);
  }
  const signature = [...packs.values()].map((pack) => `${pack.id}@${pack.version}`).join(",");
  if (signature !== announcedSignature) {
    announcedSignature = signature;
    if (packs.size > 0 || previousSize > 0) announceSoon();
  }
}

/**
 * The loaded packs' picture files, for Discord presence (issue #840): posted as they are (a `Set` survives the
 * structured clone), so the main thread does no work for it. A pack held only for its Mod Store cover is listed too,
 * harmlessly: no game uses its cards, and it has no card pictures.
 */
export function presencePackTable(): readonly {
  readonly id: string;
  readonly version: string;
  readonly languages: PackLanguages | undefined;
  readonly files: ReadonlySet<string>;
  readonly zipSha256: string | undefined;
}[] {
  return [...packs.values()].map(({ id, version, languages, files, zipSha256 }) => ({
    id,
    version,
    languages,
    files,
    zipSha256,
  }));
}

/**
 * The picture of custom card `code` in language `lang` (the player's, falling back to the pack's base language), or
 * null when there is none yet: the pack is not loaded, has no picture for the card, or its URL is still being read
 * (an art change is announced when it lands).
 */
export function packArtFor(code: string, lang: string): ArtSource | null {
  const id = packIdOfCardCode(code);
  const pack = id === undefined ? undefined : packs.get(id);
  if (!pack) return null;
  const has = (candidate: string): boolean => pack.files.has(candidate);
  let path = resolvePackCardImage(pack.languages, code, lang, has);
  // A printing a house rule derives (`x.<pack>.<official code>`, issue #1443) shows the pack's rebuilt face of that
  // official code when the pack has no picture under the full code.
  if (path === undefined && pack.houseRule) {
    const rest = code.slice(`x.${pack.id}.`.length);
    if (rest.length > 0 && !rest.includes(".")) path = resolvePackCardImage(pack.languages, rest, lang, has);
  }
  if (path === undefined) return null;
  return sourceOf(pack, path);
}

/** The derived printings' covered codes per additions array, so an in-game lookup does not re-derive them. */
const COVERED = new WeakMap<readonly unknown[], ReadonlySet<string>>();

/** The official codes (identity face, alter-ego face) the printings derived from `additions` cover (`x.<pack>.<code>`). */
function coveredCodes(packId: string, additions: readonly unknown[]): ReadonlySet<string> {
  const known = COVERED.get(additions);
  if (known) return known;
  const prefix = `x.${packId}.`;
  const covered = new Set<string>();
  for (const printing of houseRulePrintings(packId, packId, additions as readonly PackTraitAddition[], CARDS_BY_ID)) {
    for (const id of [printing.id as string, printing.alterEgo?.id as string | undefined])
      if (id?.startsWith(prefix)) covered.add(id.slice(prefix.length));
  }
  COVERED.set(additions, covered);
  return covered;
}

/**
 * A house-rule pack's rebuilt face of official face code `code` (`cards/<lang>/<code>.webp`), in `lang` or the pack's
 * base language, or null when the pack is not a loaded house rule, has no such face, or its URL is still being read.
 * `rule` is the game's embedded copy of the rule (version given): its additions say which faces the game's rule owns,
 * and only a copy that carries derived printings (`derived`) shows the printed face for a code a printing covers.
 */
export function houseRuleFaceFor(
  packId: string,
  code: string,
  lang: string,
  version?: string,
  rule?: HouseRuleFace,
): ArtSource | null {
  const pack = packs.get(packId);
  if (!pack?.houseRule) return null;
  // Only a face the rule owns (its trait additions, or the Balanced cards) and, for a game carrying the rule, the
  // version the game was set up with: any other picture or version keeps the printed face.
  if (version !== undefined && pack.version !== version) return null;
  if (version !== undefined) {
    // The game's embedded additions (cut to a printing's when the rule is off), else the installed pack's.
    const additions = (rule?.additions ?? pack.houseRule.traitAdditions ?? []) as readonly PackTraitAddition[];
    if (!additions.some((one) => one.code === code)) return null;
    // A seat on the main printing shows the printed face: the rebuilt one belongs to the derived printing. An older
    // embedded copy has no printings and applies every trait pool-wide, so its faces stay rebuilt.
    if ((rule?.derived ?? true) && !pack.houseRule.enablesMode && coveredCodes(pack.id, additions).has(code))
      return null;
  } else if (!houseRuleMayRebuild(pack.houseRule, code)) return null;
  const path = resolvePackCardImage(pack.languages, code, lang, (candidate) => pack.files.has(candidate));
  return path === undefined ? null : sourceOf(pack, path);
}

/** The loaded house-rule pack that enables `mode`, by id. */
export function packEnablingMode(mode: string): string | undefined {
  for (const pack of packs.values()) if (pack.houseRule?.enablesMode === mode) return pack.id;
  return undefined;
}

/**
 * The full-bleed picture a pack gives `code` in `role` (`pack.json`'s `pictures`: `hero` for the hero select), or null
 * when it has none or its URL is still being read. `packId` names the pack to ask instead of the card code's own (a
 * scenario pack's picture for a base-game or required-pack villain). Same lifetime and key scheme as `packArtFor`.
 */
export function packPictureFor(role: string, code: string, packId?: string): ArtSource | null {
  const id = packId ?? packIdOfCardCode(code);
  const pack = id === undefined ? undefined : packs.get(id);
  const path = pack?.pictures?.[role]?.[code];
  return pack && path !== undefined && pack.files.has(path) ? sourceOf(pack, path) : null;
}

/** The credit line the pack gives the picture `packPictureFor(role, code)` shows (`pictureCredits`), or undefined. */
export function packPictureCreditFor(role: string, code: string, packId?: string): string | undefined {
  const id = packId ?? packIdOfCardCode(code);
  return id === undefined ? undefined : packs.get(id)?.pictureCredits?.[role]?.[code];
}

/**
 * Whether a loaded pack gives `code` a full-bleed picture in `role` that it ships, read or not. A caller with a
 * fallback (a scenario tile's villain stage scan, #1215) shows the fallback only when this is false, so a picture that
 * is still being read is not replaced by the fallback for a moment. A picture whose read found no file or failed is
 * not vouched for (the change is announced), so the caller falls back to the scan. `packId` as in `packPictureFor`.
 */
export function packHasPicture(role: string, code: string, packId?: string): boolean {
  const id = packId ?? packIdOfCardCode(code);
  const pack = id === undefined ? undefined : packs.get(id);
  const path = pack?.pictures?.[role]?.[code];
  return (
    pack !== undefined &&
    path !== undefined &&
    pack.files.has(path) &&
    !unreadable.has(packArtKey(pack.id, pack.version, path))
  );
}

/**
 * Whether a loaded pack ships card `code`'s face (`cards/<lang>/<code>.webp`, in `lang` or the pack's base language),
 * read or not, so a caller can wait on a face still being read rather than fall back from it (`packArtFor`). A face
 * whose read found no file or failed is not vouched for (the change is announced), so the caller falls back, as
 * `packHasPicture` does; asking after it schedules a spaced re-read, which brings it back once the store answers.
 */
export function packShipsCardImage(code: string, lang: string): boolean {
  const id = packIdOfCardCode(code);
  const pack = id === undefined ? undefined : packs.get(id);
  const path =
    pack === undefined
      ? undefined
      : resolvePackCardImage(pack.languages, code, lang, (candidate) => pack.files.has(candidate));
  if (pack === undefined || path === undefined) return false;
  const key = packArtKey(pack.id, pack.version, path);
  if (!failedFaces.has(key)) return true;
  // A caller still wants this face: read it again on a spaced timer (only faces someone asks after are retried).
  scheduleFaceRetry(key, pack, path);
  return false;
}

/**
 * A file of pack `id` as a picture (a pack campaign's cover, `PackCampaign.art.cover`, or a story comic page), or null
 * when the pack is not loaded, does not list the file, or its URL is still being read (an art change is announced when
 * it lands).
 */
export function packFileArt(id: string, path: string): ArtSource | null {
  const pack = packs.get(id);
  return pack?.files.has(path) ? sourceOf(pack, path) : null;
}

/** Whether `packFileArt` has this file or will once it is read: false for a campaign's cover whose read failed. */
export function packFileExpected(id: string, path: string): boolean {
  const pack = packs.get(id);
  return pack !== undefined && pack.files.has(path) && !unreadable.has(packArtKey(pack.id, pack.version, path));
}

function sourceOf(pack: PackArtPack, path: string): ArtSource | null {
  const key = packArtKey(pack.id, pack.version, path);
  const url = urls.get(key);
  if (url !== undefined) return { key, url };
  ensure(pack, path);
  return null;
}

/**
 * Starts reading one file's blob URL from the store, once; an art change is announced when it lands. A role picture
 * (`pictures`) whose read fails is marked unreadable and announced once; it is read again on a capped timer and by
 * `setPackArt`'s read-ahead (`retry`), never on every ask, so a screen redrawing on that announcement does not loop on it. Any other
 * file's failure is forgotten and read again on the next ask, as before.
 */
function ensure(pack: PackArtPack, path: string, retry = false): void {
  const key = packArtKey(pack.id, pack.version, path);
  if (store && !urls.has(key) && !resolving.has(key) && (retry || !unreadable.has(key))) {
    // Only a role picture (`pack.json` `pictures`) and a campaign's cover have a fallback to steer, so only their
    // failures are remembered.
    const rolePicture =
      pack.campaignCovers?.includes(path) ||
      Object.values(pack.pictures ?? {}).some((byCode) => Object.values(byCode).includes(path));
    // A card face's failure is noted too (a custom hero's Card art tile falls back from it, `packShipsCardImage`), but
    // an ask still reads it again, as before.
    const cardFace = !rolePicture && parsePackCardImagePath(path) !== undefined;
    resolving.add(key);
    fileOfKey.set(key, { id: pack.id, path });
    store
      .objectUrl(pack.id, path)
      .then((resolved) => {
        // A pack replaced or removed while the read was out: this URL is stale.
        if (!resolving.has(key)) return;
        if (resolved !== undefined) {
          urls.set(key, resolved);
          unreadable.delete(key);
          failedFaces.delete(key);
          announceSoon();
        } else if (rolePicture) markUnreadable(key, pack, path);
        else if (cardFace) markFaceFailed(key, retry);
      })
      .catch(() => {
        if (!resolving.has(key)) return;
        if (rolePicture) markUnreadable(key, pack, path);
        else if (cardFace) markFaceFailed(key, retry);
      })
      .finally(() => resolving.delete(key));
  }
}

/**
 * Notes a failed read, announcing only the change into unreadable (a repeat failure redraws nothing), and schedules
 * the next spaced re-read (capped at a minute apart), so a store that recovers shows the picture without a pack load.
 */
function markUnreadable(key: string, pack: PackArtPack, path: string): void {
  const failures = unreadable.get(key);
  unreadable.set(key, (failures ?? 0) + 1);
  if (failures === undefined) announceSoon();
  const delay = UNREADABLE_RETRY_MS[Math.min(failures ?? 0, UNREADABLE_RETRY_MS.length - 1)]!;
  setTimeout(() => {
    // Only while this pack version is still loaded (by key: a `setPackArt` since rebuilt the pack's record) and the
    // picture is still unread.
    const current = packs.get(pack.id);
    if (unreadable.has(key) && current && packArtKey(current.id, current.version, path) === key)
      ensure(current, path, true);
  }, delay);
}

/**
 * Notes a card face's failed read. The first failure is announced, so a Card art tile falls back to the pack's picture;
 * so is a failed timed re-read, so a tile still on screen asks again and arms the next one (`packShipsCardImage`). No
 * re-read is scheduled here: only a face someone still asks after is read again on its own.
 */
function markFaceFailed(key: string, retried: boolean): void {
  const failures = failedFaces.get(key);
  failedFaces.set(key, (failures ?? 0) + 1);
  if (failures === undefined || retried) announceSoon();
}

/**
 * Schedules one spaced re-read of failed card face `path` (none while one is pending), as `markUnreadable` does. A read
 * still out when it fires keeps the re-read armed, so a slow read that then fails cannot leave the face unretried.
 */
function scheduleFaceRetry(key: string, pack: PackArtPack, path: string): void {
  if (faceRetries.has(key)) return;
  faceRetries.add(key);
  const failures = failedFaces.get(key) ?? 1;
  const delay = UNREADABLE_RETRY_MS[Math.min(failures - 1, UNREADABLE_RETRY_MS.length - 1)]!;
  setTimeout(() => {
    faceRetries.delete(key);
    const current = packs.get(pack.id);
    if (!failedFaces.has(key) || !current || packArtKey(current.id, current.version, path) !== key) return;
    // An ask's read is still out: wait it out rather than spend this re-read on nothing (a slow store).
    if (resolving.has(key)) scheduleFaceRetry(key, current, path);
    else ensure(current, path, true);
  }, delay);
}

/** Whether `key` is a pack picture's texture key. */
export const isPackArtKey = (key: string): boolean => key.startsWith("art:pack:");

/**
 * `CardArt` evicted this texture: revoke the blob URL it was loaded from and forget it. The next ask for the picture
 * reads it from the store again. Any other key is none of this module's business.
 */
export function releasePackArt(key: string): void {
  const info = fileOfKey.get(key);
  if (!info) return;
  // A DOM picture still holds a lease on this URL (`leasePackUrl`): the revoke waits for the last release, so a
  // lazy `<img>` that has not loaded yet is not left with a dead URL by a Phaser texture eviction.
  const held = urls.get(key);
  if (held !== undefined && (leaseCounts.get(held) ?? 0) > 0) {
    revokeOnRelease.set(held, key);
    return;
  }
  store?.revoke(info.id, info.path);
  // `fileOfKey` stays: `currentPackArt` needs it to resolve a source drawn before this eviction.
  urls.delete(key);
}

// Lease bookkeeping is per blob URL, not per key: a refresh can leave two generations of one key's URL alive at once,
// and each is revoked when its own last lease lets go, whatever the release order.

/** How many consumers hold each blob URL (`leasePackUrl`). */
const leaseCounts = new Map<string, number>();
/** URLs whose eviction asked for a revoke while leased (url to its key): done when the last lease is released. */
const revokeOnRelease = new Map<string, string>();

/** Blob URLs `refreshPackArt` detached from the store while a decode read them: revoked when their last decode settles. */
const detachedUrls = new Set<string>();

/** How many `CardArt` decodes read each blob URL (a subset of `leaseCounts`). */
const decodeCounts = new Map<string, number>();

export interface PackLeaseOptions {
  /** The hold is a `CardArt` decode reading the URL (`refreshPackArt` never revokes under one). */
  readonly decode?: boolean;
  /** The decode will become the key's texture: a pending eviction revoke is cancelled. */
  readonly takesTexture?: boolean;
}

/** A hold on one pack picture's blob URL, for a DOM `<img>` that outlives Phaser's texture. */
export interface PackUrlLease {
  readonly url: string;
  /** Gives the hold back (idempotent). The URL is revoked now if a texture eviction asked for it meanwhile. */
  release(): void;
}

/**
 * Holds the blob URL of pack picture `key` for a DOM consumer (a Lit panel's lazy `<img>`), so `releasePackArt`
 * defers revoking it until every lease is released. Null when the URL is not resolved (an art change is announced
 * when it arrives) or `key` is not a pack picture.
 */
export function leasePackUrl(key: string, opts: PackLeaseOptions = {}): PackUrlLease | null {
  const url = urls.get(key);
  if (url === undefined || !isPackArtKey(key)) return null;
  leaseCounts.set(url, (leaseCounts.get(url) ?? 0) + 1);
  if (opts.decode) decodeCounts.set(url, (decodeCounts.get(url) ?? 0) + 1);
  // A new texture is being made from this URL: an eviction's pending revoke is moot, the texture's own eviction asks again.
  if (opts.takesTexture) revokeOnRelease.delete(url);
  let released = false;
  return {
    url,
    release(): void {
      if (released) return;
      released = true;
      if (opts.decode) {
        const decodes = (decodeCounts.get(url) ?? 1) - 1;
        if (decodes > 0) decodeCounts.set(url, decodes);
        else {
          decodeCounts.delete(url);
          if (detachedUrls.delete(url)) URL.revokeObjectURL(url);
        }
      }
      const left = (leaseCounts.get(url) ?? 1) - 1;
      if (left > 0) {
        leaseCounts.set(url, left);
        return;
      }
      leaseCounts.delete(url);
      if (revokeOnRelease.get(url) === key) {
        revokeOnRelease.delete(url);
        if (urls.get(key) === url) releasePackArt(key);
      }
    },
  };
}

/**
 * The leases one DOM screen holds, renewed on each redraw: `begin()`, then `image(source)` for every picture drawn,
 * then `end()` once the new nodes are mounted (the old pass's leases are given back only then, so a picture never has
 * a moment with no hold), and `dispose()` when the screen goes.
 */
export class PackLeases {
  #held: PackUrlLease[] = [];
  #next: PackUrlLease[] | null = null;

  begin(): void {
    this.#next = [];
  }

  /** What to hand a DOM `<img>` for `source`: its URL (held while the screen shows it), and the key to re-resolve it by. */
  image(source: ArtSource | null): { readonly src: string | null; readonly retry?: string } {
    if (!source) return { src: null };
    if (!isPackArtKey(source.key)) return { src: source.url };
    const lease = leasePackUrl(source.key);
    if (lease && this.#next) this.#next.push(lease);
    else lease?.release();
    return { src: lease?.url ?? source.url, retry: source.key };
  }

  end(): void {
    const old = this.#held;
    this.#held = this.#next ?? this.#held;
    this.#next = null;
    if (this.#held !== old) for (const lease of old) lease.release();
  }

  dispose(): void {
    for (const lease of [...this.#held, ...(this.#next ?? [])]) lease.release();
    this.#held = [];
    this.#next = null;
  }
}

/**
 * A DOM picture failed to load `failedUrl` for `key`: the URL was revoked under it (or never good). Forgets it when it
 * is still the current one and reads the file from the store afresh; an art change is announced when the new URL is
 * in, so the screen asks again. A URL that is already newer just announces, so the screen redraws with it.
 */
export function refreshPackArt(key: string, failedUrl: string | undefined): void {
  const info = fileOfKey.get(key);
  if (!info) return;
  const current = urls.get(key);
  if (current !== undefined && (failedUrl === undefined || current === failedUrl)) {
    // A decode still reads this URL: revoking now would fail it. The URL stops being current at once (so that decode's
    // failure is a retry, not a missing scan, and a fresh URL is read and announced now); only the revoke of the old
    // blob waits for the last decode to settle. A store that cannot detach keeps the defer-and-keep behavior.
    if ((decodeCounts.get(current) ?? 0) > 0) {
      const old = store?.detach?.(info.id, info.path);
      if (old === undefined) {
        revokeOnRelease.set(current, key);
        return;
      }
      detachedUrls.add(old);
      urls.delete(key);
      const pack = packs.get(info.id);
      if (pack && key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
      return;
    }
    store?.revoke(info.id, info.path);
    urls.delete(key);
    const pack = packs.get(info.id);
    if (pack && key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
  } else if (current !== undefined) announceSoon();
}

/**
 * `source` as it stands now. A source held from before `releasePackArt` carries a revoked blob URL; asking for that
 * would fail the load and mark the picture missing. This gives the fresh URL (reading it from the store again, and
 * null until it arrives, when the change is announced). A pack source whose pack was removed or upgraded is null; any other source is returned as it is.
 */
export function currentPackArt(source: ArtSource): ArtSource | null {
  const info = fileOfKey.get(source.key);
  // A pack key no longer tracked: its pack was uninstalled or upgraded and the store revoked the URL.
  if (!info) return isPackArtKey(source.key) ? null : source;
  const url = urls.get(source.key);
  if (url !== undefined) return url === source.url ? source : { key: source.key, url };
  const pack = packs.get(info.id);
  if (pack && source.key === packArtKey(pack.id, pack.version, info.path)) ensure(pack, info.path);
  return null;
}

/** Test seam: forgets every pack and URL. */
export function resetPackArt(): void {
  packs = new Map();
  store = undefined;
  urls.clear();
  leaseCounts.clear();
  decodeCounts.clear();
  detachedUrls.clear();
  revokeOnRelease.clear();
  fileOfKey.clear();
  resolving.clear();
  unreadable.clear();
  failedFaces.clear();
  faceRetries.clear();
  if (announceTimer !== undefined) clearTimeout(announceTimer);
  announceTimer = undefined;
  announcedSignature = "";
}

setPackArtResolver(packArtFor);
setHouseRuleFaceSource({ face: houseRuleFaceFor, packEnabling: packEnablingMode });
