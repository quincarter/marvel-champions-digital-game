/**
 * Which picture the Title shows on a visit, with no scene: this visit's picture is the one the last visit preloaded for it, else a fresh
 * pick that is never the one shown last (`pickTitleArtFor`); `preloadNext` picks and warms the next visit's picture once this
 * visit has settled, so coming back to the Title does not wait on it. The DOM twin of the Phaser art layer's choosing
 * (`scenes/title-art-layer.ts`); the picture itself is painted by `mc-title-art`.
 */
import { TITLE_ART, pickTitleArtFor, titleArtSizeOf, type TitleArt } from "./title-art.js";

/** The box the art column is laid out at: null on a phone, where the picture is full-bleed under a scrim. */
export interface ArtBox {
  readonly width: number;
  readonly height: number;
}

export class TitleArtVisits {
  #lastKey: string | null = null;
  #next: TitleArt | null = null;
  readonly #pool: readonly TitleArt[];
  readonly #random: () => number;
  readonly #warm: (art: TitleArt) => void;

  constructor(
    pool: readonly TitleArt[] = TITLE_ART,
    random: () => number = Math.random,
    warm: (art: TitleArt) => void = (art) => {
      const image = new Image();
      image.src = art.url;
    },
  ) {
    this.#pool = pool;
    this.#random = random;
    this.#warm = warm;
  }

  #pick(box: ArtBox | null, density: number): TitleArt | null {
    return pickTitleArtFor(this.#pool, titleArtSizeOf, box, density, this.#lastKey, this.#random);
  }

  /** This visit's picture: the one already loaded for it, else a fresh pick. Remembered so the next visit differs. */
  choose(box: ArtBox | null, density: number): TitleArt | null {
    const art = this.#next ?? this.#pick(box, density);
    this.#lastKey = art?.key ?? null;
    this.#next = null;
    return art;
  }

  /** Picks the next visit's picture and starts loading it; once per visit. */
  preloadNext(box: ArtBox | null, density: number): void {
    if (this.#next) return;
    this.#next = this.#pick(box, density);
    if (this.#next) this.#warm(this.#next);
  }
}
