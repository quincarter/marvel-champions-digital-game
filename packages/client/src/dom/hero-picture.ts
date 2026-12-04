/**
 * A hero's face for a DOM `<img>`: the picture the Phaser `drawHeroAvatar` (`ui/seat-avatar.ts`) draws, as the URL and
 * cover crop a sheet's `image` node takes. The hero's own picture (`art/heroes/`) cropped toward the face (the upper
 * third unless the folder's `focus.json` says where it is); the identity card's hero scan when there is no picture; no
 * source at all for an unknown identity, which the box shows as its plain ground.
 */
import type { AnyCard } from "@mc/content";
import { artFor } from "../art/art-source.js";
import { HERO_ART, heroArtForIdentity } from "../art/hero-art.js";
import { isPackArtKey, packPictureFor, type PackLeases } from "../art/pack-art.js";
import type { Picture } from "../art/pictures.js";
import { POOL_CARDS } from "../content/pool.js";

/** Where the face usually is in a hero picture: the upper third. */
const FACE_FOCUS_Y = 0.22;
/** Where it usually is on the identity's card scan. */
const SCAN_FOCUS_Y = 0.3;

export interface HeroPicture {
  readonly src: string | null;
  /** The cover crop (the picture tile's cover crop). */
  readonly cover: { readonly x: number; readonly y: number; readonly centered?: boolean };
  /** The pack picture's key, for a URL that went stale under a lazy image (`mc-image-error`). */
  readonly retry?: string;
}

/** `identity`'s picture. A hero printed more than once shares the picture filed under any of its identity cards. */
export function heroPictureOf(
  identity: AnyCard | undefined,
  leases: PackLeases,
  /** "tile": the small copy where there is one (tiles, rows, a panel header); "large": the original. */
  size: "tile" | "large" = "tile",
  /**
   * The bundled picture a screen settled on for this hero (a hero with several pictures keeps one per visit); `null` says
   * the hero has none. Left out, the first picture filed under the hero is used.
   */
  chosen?: Picture | null,
  /**
   * The identity printing the deck seats (issue #1186, `Deck.identityPrinting`): its hero face is filed under the printing's
   * own code, so that scan stands in for the hero's bundled picture. A printing with no picture of its own falls back to the
   * identity's.
   */
  printing?: string,
): HeroPicture {
  const printed = printing ? printingPictureOf(identity, printing, leases) : null;
  if (printed) return printed;
  const picture =
    chosen !== undefined ? chosen : identity ? heroArtForIdentity(HERO_ART, identity.id, POOL_CARDS, () => 0) : null;
  if (picture) {
    const focus = picture.focus;
    return {
      src: size === "tile" ? (picture.tileUrl ?? picture.url) : picture.url,
      // A focus centers the crop on the point (as `coverFit` does); with none, the crop starts a fifth of the way down.
      cover:
        focus?.y !== undefined
          ? { x: focus.x ?? 0.5, y: focus.y, centered: true }
          : { x: focus?.x ?? 0.5, y: FACE_FOCUS_Y, centered: false },
    };
  }
  if (!identity) return { src: null, cover: { x: 0.5, y: SCAN_FOCUS_Y } };
  // An installed pack's hero: its own picture (leased, so the cache does not revoke it under a mounted `<img>`), else its scan.
  const held = leases.image(packPictureFor("hero", identity.id as string) ?? artFor(identity, { kind: "hero" }));
  return {
    src: held.src,
    cover: { x: 0.5, y: SCAN_FOCUS_Y },
    ...(held.retry !== undefined ? { retry: held.retry } : {}),
  };
}

/** The picture of identity printing `printing`'s hero face (a pack file under the printing's code), or null when it has none. */
function printingPictureOf(identity: AnyCard | undefined, printing: string, leases: PackLeases): HeroPicture | null {
  if (!identity) return null;
  const source =
    packPictureFor("hero", printing) ??
    artFor({ ...identity, id: printing as AnyCard["id"] } as AnyCard, { kind: "hero" });
  if (!source) return null;
  const held = leases.image(source);
  if (held.src === null) return null;
  return {
    src: held.src,
    cover: { x: 0.5, y: SCAN_FOCUS_Y },
    ...(held.retry !== undefined ? { retry: held.retry } : {}),
  };
}

/**
 * A hero tile's picture where the screen has already chosen which one (Take your seats' art setting: the game's own,
 * the card's or a promo; an installed pack's): the tile copy of it, cropped around its focal point (`fallbackY` down when
 * the folder names none). A pack picture is held through `leases` and carries its key for a stale blob URL. With none
 * chosen the identity's printed scan stands in, as `heroPictureOf` does.
 */
export function heroTilePictureOf(
  chosen: Picture | null,
  identity: AnyCard | undefined,
  leases: PackLeases,
  fallbackY = 0.34,
): HeroPicture {
  if (chosen) {
    const focus = chosen.focus;
    const cover =
      focus?.y !== undefined
        ? { x: focus.x ?? 0.5, y: focus.y, centered: true }
        : { x: focus?.x ?? 0.5, y: fallbackY, centered: false };
    if (isPackArtKey(chosen.key)) {
      const held = leases.image(chosen);
      return { src: held.src, cover, ...(held.retry !== undefined ? { retry: held.retry } : {}) };
    }
    return { src: chosen.tileUrl ?? chosen.url, cover };
  }
  if (!identity) return { src: null, cover: { x: 0.5, y: SCAN_FOCUS_Y } };
  const held = leases.image(artFor(identity, { kind: "hero" }));
  return {
    src: held.src,
    cover: { x: 0.5, y: SCAN_FOCUS_Y },
    ...(held.retry !== undefined ? { retry: held.retry } : {}),
  };
}
