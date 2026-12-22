/**
 * Full-size `art/` pictures in a build that does not carry them (#1486). An installer built with `MC_CARD_ART=none`
 * stubs each full-size picture to `mcart:<path under art/>` (`vite-art-stub.ts`), so every catalog keeps its keys, focus
 * points and small copies. The pictures come from downloaded art packs; this is where a placeholder turns into the
 * installed file's URL. The title pictures and the `?roster` / `?display` copies are always built in.
 *
 * Pure over the installed map, which `platform/native-media.ts` sets.
 */
import type { Picture } from "./pictures.js";

export const ART_PLACEHOLDER = "mcart:";

/** Installed art files' URLs, by path under `art/`. */
let installed: ReadonlyMap<string, string> = new Map();

export function setInstalledArt(files: Readonly<Record<string, string>>): void {
  installed = new Map(Object.entries(files));
}

export function isArtPlaceholder(url: string): boolean {
  return url.startsWith(ART_PLACEHOLDER);
}

/** `url` as it can be loaded: itself unless it is a placeholder, else the installed file's URL, or null without one. */
export function resolveArtUrl(url: string): string | null {
  if (!isArtPlaceholder(url)) return url;
  return installed.get(url.slice(ART_PLACEHOLDER.length)) ?? null;
}

/**
 * `picture` as a screen can draw it: with its installed file, else its built-in small copy standing in, else null (the
 * screen then draws as it does for a picture there is none of). A stand-in has its own key, so the texture loaded from it
 * is not taken for the full picture once that arrives.
 */
export function shownPicture(picture: Picture | null): Picture | null {
  if (!picture || !isArtPlaceholder(picture.url)) return picture;
  const url = resolveArtUrl(picture.url);
  if (url !== null) {
    // A small copy that could not be made is the original's placeholder too (vite-roster-art.ts): never hand it on.
    const tileUrl = picture.tileUrl === undefined ? null : resolveArtUrl(picture.tileUrl);
    const { tileUrl: _tile, ...plain } = picture;
    // A file replaced this session (a repair) has a new URL: a new key too, so the damaged one's texture is not drawn.
    const revision = /\?r=\d+$/.exec(url)?.[0];
    const rest = revision === undefined ? plain : { ...plain, key: `${plain.key}${revision}` };
    return tileUrl === null ? { ...rest, url } : { ...rest, url, tileUrl };
  }
  const tile = picture.tileUrl === undefined ? null : resolveArtUrl(picture.tileUrl);
  return tile === null ? null : { ...picture, key: `${picture.key}:tile`, url: tile };
}
