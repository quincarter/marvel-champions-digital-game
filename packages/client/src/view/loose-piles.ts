/** The piles of a loose-cards table: card-shaped stacks sharing the rect a layout gives them. */

import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { scenarioAreaTag, type BoardModel, type ScenarioDeckPanel } from "./board-model.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { scenarioAreaLabel } from "./scenario-area-pile.js";

const PILE_GAP = 10;

/**
 * One card-shaped box per pile, in whatever number of columns draws them largest: a column in a tall rect (from its
 * top), a row in a wide one (centered), a grid once a scenario brings more piles than that holds well.
 */
export function loosePileSlots(rect: Rect, count: number): readonly Rect[] {
  if (count <= 0) return [];
  let best = { columns: 1, width: -1, gap: PILE_GAP };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const gap = rows > 2 || columns > 2 ? 4 : PILE_GAP;
    const across = (rect.width - gap * (columns - 1)) / columns;
    const down = ((rect.height - gap * (rows - 1)) / rows) * CARD_ASPECT;
    const width = Math.min(across, down);
    if (width > best.width) best = { columns, width, gap };
  }
  const { columns, gap } = best;
  const width = Math.max(0, best.width);
  const height = width / CARD_ASPECT;
  const rows = Math.ceil(count / columns);
  const left = rect.x + (rect.width - columns * width - (columns - 1) * gap) / 2;
  const tall = rect.height >= rect.width;
  const top = tall ? rect.y : rect.y + (rect.height - rows * height - (rows - 1) * gap) / 2;
  return Array.from({ length: count }, (_unused, i) => ({
    x: left + (i % columns) * (width + gap),
    y: top + Math.floor(i / columns) * (height + gap),
    width,
    height,
  }));
}

const LEAST_STACKED = 24;
const LEAST_ABREAST = 20;

/**
 * The piles one over another, or side by side in a wide place, each filling its share whatever its shape: on a phone
 * the count has to be read.
 */
export function stackedPileSlots(rect: Rect, count: number): readonly Rect[] {
  // Under this a pile on another is too low to read its count.
  const low = (rect.height - 4 * (count - 1)) / Math.max(1, count) < LEAST_STACKED;
  if (rect.width > rect.height * 1.5 || (low && rect.width >= count * LEAST_ABREAST)) {
    const width = (rect.width - 4 * (count - 1)) / Math.max(1, count);
    return Array.from({ length: count }, (_unused, i) => ({ ...rect, x: rect.x + i * (width + 4), width }));
  }
  const height = (rect.height - 4 * (count - 1)) / Math.max(1, count);
  return Array.from({ length: count }, (_unused, i) => ({ ...rect, y: rect.y + i * (height + 4), height }));
}

export interface EncounterPile {
  readonly kind:
    | "encounterDeck"
    | "encounterDiscard"
    | "scenarioArea"
    | "scenarioDeck"
    | "scenarioDiscard"
    | "victoryDisplay";
  /** The word on the pile's foot, after its count. */
  readonly name: string;
  readonly count: number;
  /** What the foot reads for a count when it is not the bare number: a scenario area's "3/5" against its limit. */
  readonly countLabel?: string;
  readonly art: ArtSource | null;
  readonly instanceId: InstanceId | null;
  /** Every card in the pile, for a tap to browse. */
  readonly siblings: readonly InstanceId[];
  /** The title of the fan a tap opens; absent, the tap opens the top card. */
  readonly pileTitle?: string;
  readonly areaName?: string;
  /** A scenario deck's own name, for a card to come out of its box. */
  readonly deck?: string;
}

/** Every pile on the villain's side, in the order the table shows them. */
export function encounterPilesOf(
  model: BoardModel,
  /** The words for the encounter deck and its discard, which each table calls its own way. */
  names: { readonly deck: string; readonly discard: string },
): readonly EncounterPile[] {
  const scenarioDeck = (deck: ScenarioDeckPanel): readonly EncounterPile[] => {
    // A scenario deck's printed name is cut to its last word: "STONE DECK", not "INFINITY STONE DECK".
    const short = deck.name.trim().split(/\s+/).at(-1) ?? deck.name;
    const drawPile: EncounterPile = {
      kind: "scenarioDeck",
      deck: deck.name,
      name: t("board.pile.scenarioDeck", { name: short.toUpperCase() }),
      count: deck.deckCount,
      art: CARD_BACKS.encounter,
      instanceId: null,
      siblings: [],
    };
    if (!deck.hasDiscard) return [drawPile];
    return [
      drawPile,
      {
        kind: "scenarioDiscard",
        name: t("board.pile.scenarioDiscard", { name: short.toUpperCase() }),
        count: deck.discardCount,
        art: deck.discardTopArt,
        instanceId: deck.discardTopInstanceId,
        siblings: deck.discard,
        pileTitle: t("board.pile.scenarioDiscardTitle", { name: `${short.charAt(0).toUpperCase()}${short.slice(1)}` }),
      },
    ];
  };
  return [
    {
      kind: "encounterDeck",
      name: names.deck,
      count: model.encounterPiles.deck,
      art: model.encounterDeckTopArt ?? CARD_BACKS.encounter,
      instanceId: model.encounterDeckTopInstanceId,
      siblings: [],
    },
    {
      kind: "encounterDiscard",
      name: names.discard,
      count: model.encounterPiles.discard,
      art: model.encounterDiscardTop,
      instanceId: model.encounterDiscardTopInstanceId,
      siblings: model.encounterDiscard,
    },
    ...model.scenarioDecks.flatMap(scenarioDeck),
    ...model.scenarioAreas.map((area): EncounterPile => ({
      kind: "scenarioArea",
      name: scenarioAreaLabel(area.name).toUpperCase(),
      count: area.count,
      countLabel: scenarioAreaTag(area),
      art: area.topArt,
      instanceId: area.instanceIds.at(-1) ?? null,
      siblings: [...area.instanceIds].reverse(),
      areaName: area.name,
    })),
    // Most games never send a card here, so the pile only takes a slot once one has.
    ...(model.victoryDisplay.length > 0
      ? [
          {
            kind: "victoryDisplay" as const,
            name: t("board.pile.victory"),
            count: model.victoryDisplay.length,
            art: model.victoryDisplayTop,
            instanceId: model.victoryDisplay[0]!,
            siblings: model.victoryDisplay,
            pileTitle: t("board.pile.victoryDisplay"),
          },
        ]
      : []),
  ];
}

/** How tall a key's glyph is over a pile, and what it keeps clear at a count in the middle, with "low" under it. */
export const PILE_HINT = 14;
const HINT_CLEAR = { count: 22, low: 33 } as const;

/**
 * Where a key's glyph lies on a pile, from its top: the middle, unless the count stands there (`foot` 0, as a painter
 * says it); then under the count, or over it where "low" takes that room.
 */
export function hintTop(
  box: Pick<Rect, "height">,
  foot: number | null,
  runsOut = false,
  /** How tall the glyph is at the hint size in use. */
  shown = PILE_HINT,
): number {
  if (foot !== 0) return box.height * 0.5;
  const under = box.height - PILE_HINT - 4;
  const clear = (runsOut ? HINT_CLEAR.low : HINT_CLEAR.count) + (shown - PILE_HINT) / 2;
  return under >= box.height / 2 + clear ? under : 2;
}
