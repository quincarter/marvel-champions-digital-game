/**
 * Which story pages (#1682) are due, which of their pictures a run shows, what they say and where they sit on screen.
 * Pure over `campaign/story-pages/` and a run's record.
 */
import type { CardLanguage } from "../art/card-language.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import type { StoryAnchor, StoryCrop, StoryPage, StoryPicture } from "../campaign/story-pages/types.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { logConditionHolds } from "./battle-story-model.js";
import type { Rect } from "./layout.js";
import { seededPick } from "./seeded-pick.js";

/** Where the campaign is: the Market opening, a briefing ready to read, or a game just over. */
export type StoryStop =
  | { readonly kind: "market"; readonly nodeId: string }
  | { readonly kind: "briefing"; readonly nodeId: string }
  | { readonly kind: "won"; readonly nodeId: string };

type StoryRecord = Pick<CampaignRecord, "history" | "shared" | "seats">;

/** The pages due at this stop, in the order they are read. */
export function storyPagesAt(pages: readonly StoryPage[], stop: StoryStop, record: StoryRecord): readonly StoryPage[] {
  if (stop.kind === "won") {
    return pages.filter(({ moment }) => moment.kind === "after" && !moment.when && moment.scenarioId === stop.nodeId);
  }
  const of = (kind: "market" | "before") =>
    pages.filter(({ moment }) => moment.kind === kind && moment.scenarioId === stop.nodeId);
  if (stop.kind === "market") return of("market");
  // A page that waits on the log: only straight after its scenario, not on a later visit or after another game.
  const waited = pages.filter(({ moment }) => {
    if (moment.kind !== "after" || !moment.when) return false;
    const last = record.history.at(-1);
    return (
      last?.nodeId === moment.scenarioId &&
      last.outcome === "won" &&
      logConditionHolds(
        moment.when,
        record.shared,
        record.seats.map((seat) => ({ seatNumber: seat.seatNumber, fields: seat.fields })),
      )
    );
  });
  return [...waited, ...of("before")];
}

/** The pictures of a page this run reads, leaving out the ones there is no file for. */
export function storyPicturesOf(
  page: StoryPage,
  seed: string,
  has: (name: string) => boolean,
): readonly StoryPicture[] {
  const present = page.pictures.filter((picture) => has(picture.name));
  if (page.show === "sequence") return present;
  const key = `${seed}:${page.id}`;
  // Picked over all of them, so a file arriving later never changes a run that already had its own.
  const own = seededPick(page.pictures, key);
  const pick = own && has(own.name) ? own : seededPick(present, key);
  return pick ? [pick] : [];
}

/** The hero the log field a page waits on names, if it names a card. */
export function storyHolderOf(page: StoryPage, record: Pick<CampaignRecord, "shared">): string | null {
  const flag = page.moment.kind === "after" ? page.moment.when?.flag : undefined;
  const value = flag === undefined ? undefined : record.shared[flag];
  return value?.kind === "cardRef" && value.cardId ? (value.cardId as string) : null;
}

/** Hero names already in the player's language. */
export interface StoryCast {
  readonly you: string;
  readonly holder?: string;
  /** More than one hero is seated. */
  readonly together?: boolean;
}

export interface StoryWords {
  readonly caption: string;
  readonly speech: { readonly name: string; readonly text: string } | null;
}

export function storyWords(picture: StoryPicture, cast: StoryCast, lang: CardLanguage): StoryWords {
  const named = (words: string): string =>
    comicTextIn(words, lang)
      .replaceAll("{you}", cast.you)
      .replaceAll("{holder}", cast.holder ?? cast.you);
  const caption = named(cast.together || !picture.solo ? picture.caption : picture.solo);
  const speech = picture.speech;
  return {
    caption,
    speech: speech ? { name: lang === "es" ? speech.nameEs : speech.name, text: named(speech.text) } : null,
  };
}

/** A crop in the source picture's own pixels. */
export function storyPanelOf(
  crop: StoryCrop,
  source: { readonly width: number; readonly height: number },
): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  return {
    x: crop.x0 * source.width,
    y: crop.y0 * source.height,
    w: (crop.x1 - crop.x0) * source.width,
    h: (crop.y1 - crop.y0) * source.height,
  };
}

/** The most a framed picture is stretched past its own pixels. */
export const FRAMED_MAX_SCALE = 1.25;
/** The most a full-bleed picture is stretched; a smaller one is framed instead. */
export const BLEED_MAX_SCALE = 1.5;

interface Size {
  readonly width: number;
  readonly height: number;
}

/** The rows the header and the buttons take, and whether the button row is the slim one of a short screen. */
export interface StoryChrome {
  readonly tall: boolean;
  readonly short: boolean;
  readonly header: number;
  readonly bar: number;
}

export function storyChrome(screen: Size): StoryChrome {
  const short = screen.height < 500;
  const narrow = screen.width < 600;
  return {
    tall: screen.height >= screen.width,
    short,
    header: short ? 46 : narrow ? 60 : 68,
    bar: short ? 56 : narrow ? 68 : 88,
  };
}

export interface BleedPlacement {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/**
 * A picture covering the whole screen, centred on the middle of `crop` as far as it can be without showing anything
 * outside the picture. A band too tall for the screen shows from its top, where the faces are. `zoom` above 1 is the
 * slow drift; `cutTop` of the picture's height is never shown, zooming in if that takes it.
 */
export function storyBleed(screen: Size, source: Size, crop: StoryCrop, zoom = 1, cutTop = 0): BleedPlacement {
  const scale = Math.max(screen.width / source.width, screen.height / (source.height * (1 - cutTop))) * zoom;
  const place = (room: number, size: number, middle: number): number =>
    Math.min(0, Math.max(room - size * scale, room / 2 - middle * size * scale));
  const tall = crop.y1 - crop.y0;
  const cut = tall < 1 && tall * source.height * scale > screen.height;
  const y = place(
    screen.height,
    source.height,
    cut ? crop.y0 + screen.height / (2 * source.height * scale) : (crop.y0 + crop.y1) / 2,
  );
  return {
    scale,
    x: place(screen.width, source.width, (crop.x0 + crop.x1) / 2),
    y: Math.min(y, -cutTop * source.height * scale || 0),
  };
}

/** A framed picture's rect: as much of `area` as the panel's shape and its own pixels allow. */
export function storyFrame(area: Rect, panel: { readonly w: number; readonly h: number }): Rect {
  const scale = Math.max(0, Math.min(area.width / panel.w, area.height / panel.h, FRAMED_MAX_SCALE));
  const width = panel.w * scale;
  const height = panel.h * scale;
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
}

/** Where a box of `size` sits for an anchor, inside `safe` (below the header, above the buttons). */
export function storyAnchor(anchor: StoryAnchor, safe: Rect, size: Size): { readonly x: number; readonly y: number } {
  const [edge, side] = anchor.split("-");
  const x =
    side === "left"
      ? safe.x
      : side === "right"
        ? safe.x + safe.width - size.width
        : safe.x + (safe.width - size.width) / 2;
  return { x, y: edge === "top" ? safe.y : safe.y + safe.height - size.height };
}
