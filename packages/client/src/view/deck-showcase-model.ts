/**
 * Deck check's Showcase picture (#1443, from #1424 §7; made readable in #1556): the whole deck as one image to post on
 * Discord or elsewhere. A header (the deck's name, the hero's name, the aspect stamps and the card count, and with
 * "Show usage" on the deck's games and wins), then one continuous grid of card faces at a readable size: the hero
 * first, then the cards that start the game in play (Spectrum's energy forms), the deck by type, and the identity's
 * separate decks (Storm's Weather deck), which the count leaves out. A group's label sits over its first card; a player
 * side scheme takes two cells side by side; a card that runs more than one copy carries "×N" on its bottom edge, left,
 * where the artist credit is.
 *
 * Pure decisions only: what the picture says (`ShowcaseSpec`, plain data that crosses to the worker) and where each
 * part goes (`showcaseLayout`, which also picks the number of columns). `art/deck-showcase-paint.ts` draws it;
 * `workers/deck-showcase.worker.ts` runs that off the main thread.
 */
import type { AnyCard, Deck } from "@mc/content";
import type { CardPool } from "@mc/engine";
import { artFor, type ArtSource } from "../art/art-source.js";
import type { CardCorners } from "../art/card-corners.js";
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural } from "../i18n/translate.js";
import { accent, surface } from "../tokens.js";
import { aspectStampsOf } from "./aspect-stamp.js";
import { plannedCameoAlly } from "./cameo.js";
import { localizedLabelOf } from "./card-text.js";
import { deckFaceGroups } from "./deck-faces.js";
import { deckListGroupsOf, deckStatsOf, outsideDeckGroupsOf } from "./deck-stats.js";

export interface ShowcaseCard {
  readonly name: string;
  /** Copies; "×N" is drawn from 2 up. */
  readonly quantity: number;
  /** The scan's URL, or null for a card with none (drawn as a named plate). */
  readonly url: string | null;
  /** A landscape card (a player side scheme): it takes two cells side by side. */
  readonly wide?: boolean;
  /** "★ 14 uses" with "Show usage" on, for one of the deck's five most used cards; absent otherwise. */
  readonly uses?: string;
}

export interface ShowcaseGroup {
  /** "ALLIES · 7", "HERO". */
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
  /** "40 cards": the deck's own, never the separate decks'. */
  readonly count: string;
  /** "12 games · 7 wins" with "Show usage" on; null otherwise. */
  readonly record: string | null;
  readonly groups: readonly ShowcaseGroup[];
  /** The plate's word on a card with no scan. */
  readonly noScan: string;
  /** The card corners setting (`Settings.cardCorners`): each face is cut as the rest of the game cuts it. */
  readonly corners: CardCorners;
  readonly colors: {
    readonly ground: string;
    readonly paper: string;
    readonly muted: string;
    readonly accent: string;
    readonly plate: string;
    readonly plateInk: string;
    /** The most used cards' frame and tag. */
    readonly gold: string;
  };
}

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** What the player's finished games say about this deck (`DeckInsights.decks`, `view/deck-insights.ts`). */
export interface ShowcaseUsage {
  readonly games: number;
  readonly wins: number;
  /** Card id to times played, and to abilities used. */
  readonly plays: Readonly<Record<string, number>>;
  readonly activations: Readonly<Record<string, number>>;
}

export interface ShowcaseInput {
  readonly deck: Deck;
  readonly pool: CardPool;
  readonly cardsById: ReadonlyMap<string, AnyCard>;
  /** The hero's display name (`identityLabelOf`). */
  readonly heroName: string;
  readonly language: CardLanguage;
  /**
   * The day this list was last played, worded, when it is not simply a deck's own (#1827); null for one that never was.
   */
  readonly playedOn?: string | null;
  /** A scan's URL to fetch: a pack card's URL held for as long as the picture is being made. */
  readonly urlOf: (source: ArtSource | null) => string | null;
  readonly corners: CardCorners;
  /** The deck's games, when "Show usage" is on; null or absent leaves the picture without them. */
  readonly usage?: ShowcaseUsage | null;
}

/** How many of the deck's cards "Show usage" marks. */
export const SHOWCASE_TOP_USED = 5;

/**
 * The deck's most used cards (plays and abilities used, most first, the deck's order between equals), at most
 * `SHOWCASE_TOP_USED`, with their counts. Resource cards are left out: the game records no use of a resource
 * card's ability among the activations, so their number would undercount them (a known limit, #1556).
 */
export function mostUsedCards(
  deck: Pick<Deck, "cards">,
  cardsById: ReadonlyMap<string, AnyCard>,
  usage: Pick<ShowcaseUsage, "plays" | "activations">,
): ReadonlyMap<string, number> {
  const seen = new Set<string>();
  const ranked: { id: string; uses: number; order: number }[] = [];
  deck.cards.forEach((entry, order) => {
    const id = entry.cardId as string;
    if (seen.has(id)) return;
    seen.add(id);
    if (cardsById.get(id)?.type === "resource") return;
    const uses = (usage.plays[id] ?? 0) + (usage.activations[id] ?? 0);
    if (uses > 0) ranked.push({ id, uses, order });
  });
  ranked.sort((a, b) => b.uses - a.uses || a.order - b.order);
  return new Map(ranked.slice(0, SHOWCASE_TOP_USED).map((card) => [card.id, card.uses]));
}

export function deckShowcaseSpec(input: ShowcaseInput): ShowcaseSpec {
  const { deck, pool, cardsById, language } = input;
  const stats = deckStatsOf(deck, pool);
  const identity = deckFaceGroups(deck, cardsById).find((group) => group.identity);
  const top = input.usage ? mostUsedCards(deck, cardsById, input.usage) : new Map<string, number>();
  const cardOf = (entry: { readonly cardId: unknown; readonly name: string; readonly quantity: number }) => {
    const id = entry.cardId as string;
    const card = cardsById.get(id);
    const uses = top.get(id);
    return {
      name: entry.name,
      quantity: entry.quantity,
      url: input.urlOf(artFor(card, { kind: "front" })),
      ...(card?.type === "player_side_scheme" ? { wide: true } : {}),
      ...(uses !== undefined ? { uses: tPlural("showcase.uses", uses, undefined, language) } : {}),
    } satisfies ShowcaseCard;
  };
  const labelled = (label: string, count: number): string => `${label.toUpperCase()} · ${count}`;
  const hero: ShowcaseGroup = {
    label: t("aspect.hero", undefined, language).toUpperCase(),
    cards: [{ name: input.heroName, quantity: 1, url: input.urlOf(identity?.tiles[0]?.art ?? null) }],
  };
  // The setup group (the cards that start the game in play: the permanents) comes first, so it sits beside the hero.
  const deckGroups = deckListGroupsOf(deck, pool, "type", true, language).map((group): ShowcaseGroup => ({
    label: labelled(group.label, group.count),
    cards: group.entries.map(cardOf),
  }));
  // The identity's separate decks (#960's source), outside the deck and its count. Not its obligation or nemesis set.
  const separate = outsideDeckGroupsOf(deck.identityCardId, pool, language)
    .filter((group) => group.key.startsWith("separate:"))
    .map((group): ShowcaseGroup => ({ label: labelled(group.label, group.count), cards: group.entries.map(cardOf) }));
  // The ally planned for Cameo (#1655), outside the deck and its count like the separate decks.
  const planned = plannedCameoAlly(deck, cardsById);
  const plan: readonly ShowcaseGroup[] = planned
    ? [
        {
          label: t("cameoPlan.showcase", undefined, language).toUpperCase(),
          cards: [cardOf({ cardId: planned.id, name: localizedLabelOf(planned, language), quantity: 1 })],
        },
      ]
    : [];
  const usage = input.usage;
  return {
    title: deck.name,
    hero:
      input.playedOn === undefined
        ? input.heroName
        : input.playedOn === null
          ? t("showcase.neverPlayedHero", { hero: input.heroName }, language)
          : t("showcase.asPlayedHero", { hero: input.heroName, date: input.playedOn }, language),
    stamps: aspectStampsOf(deck.aspects, language).map((stamp) => ({
      label: stamp.label.toUpperCase(),
      fill: css(stamp.fill),
      ink: css(stamp.ink),
    })),
    count: t("showcase.count", { count: stats.countedCards }, language),
    record: usage
      ? `${tPlural("showcase.games", usage.games, undefined, language)} · ${tPlural("showcase.wins", usage.wins, undefined, language)}`
      : null,
    groups: [hero, ...deckGroups, ...separate, ...plan],
    noScan: t("deckCheck.noScan", undefined, language),
    corners: input.corners,
    colors: {
      ground: surface.ink.css,
      paper: surface.paper.css,
      muted: "#a8a196",
      accent: accent.heroRed.css,
      plate: surface.parchment.css,
      plateInk: surface.ink.css,
      gold: "#e8b730",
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
  /** The picture's size in layout units: what `paintShowcase` draws in. */
  readonly width: number;
  readonly height: number;
  /** The canvas's size in pixels: the layout scaled by `scale`, down where a phone's canvas could not hold it. */
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly scale: number;
  /** The grid's columns, picked for the deck (`showcaseColumns`). */
  readonly columns: number;
  /** The deck's name, the hero's name and the stamps' row, each by its baseline (x is the left edge). */
  readonly titleAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly heroAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly stampsAt: { readonly x: number; readonly y: number; readonly height: number };
  /** Right-aligned against `x`. */
  readonly countAt: { readonly x: number; readonly y: number; readonly size: number };
  readonly headerRule: Box;
  readonly groups: readonly {
    /** Over the group's first card, by its baseline; cut to `maxWidth` (up to the next label on its row). */
    readonly labelAt: { readonly x: number; readonly y: number; readonly size: number; readonly maxWidth: number };
    readonly cells: readonly Box[];
  }[];
}

/** A card cell: near a scan's own size (about 630 by 900), so the text on a card reads in the picture. */
export const SHOWCASE_CARD = { width: 440, height: 630 } as const;
/** The columns the grid may take. */
export const SHOWCASE_MIN_COLUMNS = 6;
export const SHOWCASE_MAX_COLUMNS = 10;
const PAD = 64;
const GAP = 24;
/** The band over a row in which its groups' labels sit. */
const LABEL_LANE = 72;
const LABEL_SIZE = 52;
const HEADER = 300;
/**
 * The largest canvas the picture is drawn on: iOS Safari's canvas area limit (4096 × 4096), which Android's WebView
 * also holds, and a side no browser refuses. A bigger picture is drawn smaller, never refused.
 */
export const SHOWCASE_MAX_AREA = 16_777_216;
export const SHOWCASE_MAX_SIDE = 16_384;

export interface ShowcasePacking {
  readonly columns: number;
  readonly rows: number;
  /** Cells left empty: the last cell of a row a side scheme could not start in, and the end of the last row. */
  readonly empty: number;
  /** Each card's row and column. */
  readonly at: readonly { readonly row: number; readonly column: number }[];
}

/** `spans` (1, or 2 for a side scheme) packed in order into rows of `columns`, a two-cell card never split. */
export function packShowcase(spans: readonly number[], columns: number): ShowcasePacking {
  let row = 0;
  let column = 0;
  let empty = 0;
  const at: { row: number; column: number }[] = [];
  for (const span of spans) {
    if (column + span > columns) {
      empty += columns - column;
      row++;
      column = 0;
    }
    at.push({ row, column });
    column += span;
    if (column === columns) {
      row++;
      column = 0;
    }
  }
  if (column > 0) {
    empty += columns - column;
    row++;
  }
  return { columns, rows: row, empty, at };
}

/**
 * The columns for these cards, from 6 to 10: the count that leaves the fewest empty cells, and between equals the most
 * columns (a shorter, wider picture, as a chat shows best).
 */
export function showcaseColumns(spans: readonly number[]): number {
  let best = packShowcase(spans, SHOWCASE_MAX_COLUMNS);
  for (let columns = SHOWCASE_MAX_COLUMNS - 1; columns >= SHOWCASE_MIN_COLUMNS; columns--) {
    const packed = packShowcase(spans, columns);
    if (packed.empty < best.empty) best = packed;
  }
  return best.columns;
}

/** The scale that keeps a `width` by `height` picture inside the canvas limits (1 when it fits). */
export function showcaseScale(width: number, height: number): number {
  return Math.min(
    1,
    Math.sqrt(SHOWCASE_MAX_AREA / (width * height)),
    SHOWCASE_MAX_SIDE / width,
    SHOWCASE_MAX_SIDE / height,
  );
}

export function showcaseLayout(spec: Pick<ShowcaseSpec, "groups">): ShowcaseLayout {
  const cards = spec.groups.flatMap((group, g) => group.cards.map((card, i) => ({ card, g, first: i === 0 })));
  const spans = cards.map(({ card }) => (card.wide ? 2 : 1));
  const packed = packShowcase(spans, showcaseColumns(spans));
  const { columns } = packed;
  const { width: cw, height: ch } = SHOWCASE_CARD;
  const gridWidth = columns * cw + (columns - 1) * GAP;
  const width = gridWidth + 2 * PAD;
  const headerRule: Box = { x: PAD, y: PAD + HEADER - 4, width: gridWidth, height: 4 };
  // A row has a label band only when a group starts in it.
  const labelled = new Set<number>();
  cards.forEach((entry, i) => {
    if (entry.first) labelled.add(packed.at[i]!.row);
  });
  const rowTop: number[] = [];
  let y = headerRule.y + headerRule.height + 32;
  for (let row = 0; row < packed.rows; row++) {
    if (labelled.has(row)) y += LABEL_LANE;
    rowTop.push(y);
    y += ch + GAP;
  }
  const height = y - GAP + PAD;
  const cellOf = (i: number): Box => {
    const { row, column } = packed.at[i]!;
    const span = spans[i]!;
    return { x: PAD + column * (cw + GAP), y: rowTop[row]!, width: span * cw + (span - 1) * GAP, height: ch };
  };
  const groups = spec.groups.map(() => ({
    labelAt: { x: 0, y: 0, size: LABEL_SIZE, maxWidth: 0 },
    cells: [] as Box[],
  }));
  cards.forEach((entry, i) => {
    const cell = cellOf(i);
    const group = groups[entry.g]!;
    group.cells.push(cell);
    if (!entry.first) return;
    // The label runs to the next group's first card on the same row, or to the grid's edge.
    const row = packed.at[i]!.row;
    const next = cards.findIndex((other, j) => j > i && other.first && packed.at[j]!.row === row);
    const end = next === -1 ? PAD + gridWidth : cellOf(next).x - GAP;
    group.labelAt = { x: cell.x, y: cell.y - 20, size: LABEL_SIZE, maxWidth: end - cell.x };
  });
  const scale = showcaseScale(width, height);
  return {
    width,
    height,
    pixelWidth: Math.max(1, Math.floor(width * scale)),
    pixelHeight: Math.max(1, Math.floor(height * scale)),
    scale,
    columns,
    titleAt: { x: PAD, y: PAD + 110, size: 120 },
    heroAt: { x: PAD, y: PAD + 186, size: 56 },
    stampsAt: { x: PAD, y: PAD + 214, height: 56 },
    countAt: { x: PAD + gridWidth, y: PAD + 110, size: 72 },
    headerRule,
    groups,
  };
}

/** How many cards the picture marks as most used ("Show usage"). */
export function showcaseMarks(spec: Pick<ShowcaseSpec, "groups">): number {
  return spec.groups.reduce((sum, group) => sum + group.cards.filter((card) => card.uses).length, 0);
}

/** Every distinct scan the picture draws, for the worker to fetch once each. */
export function showcaseUrls(spec: ShowcaseSpec): readonly string[] {
  const urls = new Set<string>();
  for (const group of spec.groups) for (const card of group.cards) if (card.url) urls.add(card.url);
  return [...urls];
}

/**
 * The picture's file name: the deck's name, kept to letters, digits and dashes. A saved picture is a JPEG (a PNG of a
 * readable deck runs 10 to 16 MB); the clipboard takes the PNG.
 */
export function showcaseFileName(deckName: string, extension: "jpg" | "png" = "jpg"): string {
  const stem = deckName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${stem || "deck"}-showcase.${extension}`;
}
