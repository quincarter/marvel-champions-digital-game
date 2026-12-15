/**
 * Deck check's Showcase picture (#1443, from #1424 §7): the whole deck as one compact image to post on Discord or
 * elsewhere. A header for the hero (the identity's hero face, the deck's name, the hero's name, the aspect stamps and
 * the card count), then the deck's card faces in a grid grouped by type, a copy count on each card that runs more than
 * one.
 *
 * Pure decisions only: what the picture says (`ShowcaseSpec`, plain data that crosses to the worker) and where each
 * part goes (`showcaseLayout`). `art/deck-showcase-paint.ts` draws it; `workers/deck-showcase.worker.ts` runs that off
 * the main thread.
 */
import type { AnyCard, Deck } from "@mc/content";
import type { CardPool } from "@mc/engine";
import { artFor, type ArtSource } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { accent, surface } from "../tokens.js";
import { aspectStampsOf } from "./aspect-stamp.js";
import { deckFaceGroups } from "./deck-faces.js";
import { deckListGroupsOf, deckStatsOf } from "./deck-stats.js";

export interface ShowcaseCard {
  readonly name: string;
  readonly quantity: number;
  /** The scan's URL, or null for a card with none (drawn as a named plate). */
  readonly url: string | null;
}

export interface ShowcaseGroup {
  /** "ALLIES · 7". */
  readonly label: string;
  readonly cards: readonly ShowcaseCard[];
}

export interface ShowcaseStamp {
  readonly label: string;
  /** CSS colors. */
  readonly fill: string;
  readonly ink: string;
}

export interface ShowcaseSpec {
  /** The deck's own name. */
  readonly title: string;
  /** The hero's name. */
  readonly hero: string;
  readonly stamps: readonly ShowcaseStamp[];
  /** "40 cards". */
  readonly count: string;
  /** The identity's hero face, or null when it has no scan. */
  readonly heroArt: string | null;
  readonly groups: readonly ShowcaseGroup[];
  /** The plate's word on a card with no scan. */
  readonly noScan: string;
  readonly colors: {
    readonly ground: string;
    readonly paper: string;
    readonly muted: string;
    readonly accent: string;
    readonly plate: string;
    readonly plateInk: string;
  };
}

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

export interface ShowcaseInput {
  readonly deck: Deck;
  readonly pool: CardPool;
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  /** The hero's display name (`identityLabelOf`). */
  readonly heroName: string;
  readonly language: CardLanguage;
  /** A scan's URL to fetch: a pack card's URL held for as long as the picture is being made. */
  readonly urlOf: (source: ArtSource | null) => string | null;
}

export function deckShowcaseSpec(input: ShowcaseInput): ShowcaseSpec {
  const { deck, pool, cardsById, language } = input;
  const stats = deckStatsOf(deck, pool);
  const identity = deckFaceGroups(deck, cardsById).find((group) => group.identity);
  const groups = deckListGroupsOf(deck, pool, "type", true, language).map((group): ShowcaseGroup => ({
    label: `${group.label.toUpperCase()} · ${group.count}`,
    cards: group.entries.map((entry) => ({
      name: entry.name,
      quantity: entry.quantity,
      url: input.urlOf(artFor(cardsById.get(entry.cardId as string), { kind: "front" })),
    })),
  }));
  return {
    title: deck.name,
    hero: input.heroName,
    stamps: aspectStampsOf(deck.aspects, language).map((stamp) => ({
      label: stamp.label.toUpperCase(),
      fill: css(stamp.fill),
      ink: css(stamp.ink),
    })),
    count: t("showcase.count", { count: stats.countedCards }, language),
    heroArt: input.urlOf(identity?.tiles[0]?.art ?? null),
    groups,
    noScan: t("deckCheck.noScan", undefined, language),
    colors: {
      ground: surface.ink.css,
      paper: surface.paper.css,
      muted: "#a8a196",
      accent: accent.heroRed.css,
      plate: surface.parchment.css,
      plateInk: surface.ink.css,
    },
  };
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ShowcaseLayout {
  readonly width: number;
  readonly height: number;
  readonly heroArt: Box;
  /** The deck's name, the hero's name and the stamps' row, each by its baseline (x is the left edge). */
  readonly titleAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly heroAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly stampsAt: { readonly x: number; readonly y: number; readonly height: number };
  /** Right-aligned against `x`. */
  readonly countAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly headerRule: Box;
  readonly groups: readonly {
    readonly labelAt: { readonly x: number; readonly y: number; readonly size: number };
    readonly cells: readonly Box[];
  }[];
}

/** The picture's width, in pixels: wide enough for ten cards a row, which Discord shows whole. */
export const SHOWCASE_WIDTH = 1600;
const PAD = 40;
const GAP = 12;
const CARD_WIDTH = 136;
/** A card face is 5 wide to 7 tall. */
const CARD_HEIGHT = Math.round((CARD_WIDTH * 7) / 5);
const HERO_ART = { width: 176, height: Math.round((176 * 7) / 5) };
const GROUP_LABEL = 34;
const GROUP_GAP = 26;

/** How many cards fit a row of the picture. */
export const SHOWCASE_COLUMNS = Math.floor((SHOWCASE_WIDTH - 2 * PAD + GAP) / (CARD_WIDTH + GAP));

export function showcaseLayout(spec: Pick<ShowcaseSpec, "groups">): ShowcaseLayout {
  const heroArt: Box = { x: PAD, y: PAD, ...HERO_ART };
  const textX = heroArt.x + heroArt.width + 32;
  const headerBottom = heroArt.y + heroArt.height;
  const headerRule: Box = { x: PAD, y: headerBottom + 24, width: SHOWCASE_WIDTH - 2 * PAD, height: 4 };
  // The grid is centered: the space a full row leaves is split between its two sides.
  const gridWidth = SHOWCASE_COLUMNS * CARD_WIDTH + (SHOWCASE_COLUMNS - 1) * GAP;
  const gridX = Math.floor((SHOWCASE_WIDTH - gridWidth) / 2);
  let y = headerRule.y + headerRule.height + 28;
  const groups = spec.groups.map((group) => {
    const labelAt = { x: gridX, y: y + GROUP_LABEL - 6, size: 32 };
    y += GROUP_LABEL + 10;
    const cells = group.cards.map((_, i): Box => {
      const column = i % SHOWCASE_COLUMNS;
      const row = Math.floor(i / SHOWCASE_COLUMNS);
      return {
        x: gridX + column * (CARD_WIDTH + GAP),
        y: y + row * (CARD_HEIGHT + GAP),
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
      };
    });
    const rows = Math.ceil(group.cards.length / SHOWCASE_COLUMNS);
    y += rows * (CARD_HEIGHT + GAP) - GAP + GROUP_GAP;
    return { labelAt, cells };
  });
  return {
    width: SHOWCASE_WIDTH,
    height: Math.max(y - GROUP_GAP + PAD, headerRule.y + headerRule.height + PAD),
    heroArt,
    titleAt: { x: textX, y: heroArt.y + 76, size: 76 },
    heroAt: { x: textX, y: heroArt.y + 126, size: 34 },
    stampsAt: { x: textX, y: heroArt.y + 150, height: 40 },
    countAt: { x: SHOWCASE_WIDTH - PAD, y: heroArt.y + 76, size: 40 },
    headerRule,
    groups,
  };
}

/** Every distinct scan the picture draws, for the worker to fetch once each. */
export function showcaseUrls(spec: ShowcaseSpec): readonly string[] {
  const urls = new Set<string>();
  if (spec.heroArt) urls.add(spec.heroArt);
  for (const group of spec.groups) for (const card of group.cards) if (card.url) urls.add(card.url);
  return [...urls];
}

/** The picture's file name: the deck's name, kept to letters, digits and dashes. */
export function showcaseFileName(deckName: string): string {
  const stem = deckName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${stem || "deck"}-showcase.png`;
}
