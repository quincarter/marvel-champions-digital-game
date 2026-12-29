/** The catalogue as the shelves' tiles: worded, marked, and with the picture each would print. */

import type { CardLanguage } from "../../../art/card-language.js";
import { fromSiteRoot } from "../../../view/site-root.js";
import { matFor, type MatArtSources } from "../mat-art.js";
import {
  HERO_MATS,
  VILLAIN_MATS,
  MATCH_VILLAIN,
  isMatOpen,
  type MatEntry,
  type MatProgress,
} from "../mat-catalogue.js";
import type { MatOptions } from "../mat-options.js";
import { MAT_WORDS } from "../mat-words.js";
import type { MatThumb, MatTileView } from "../mc-mat-shelf/mc-mat-shelf.types.js";

export interface MatTilesInput {
  readonly options: MatOptions;
  readonly who: MatProgress;
  readonly language: CardLanguage;
  /** The player's picture, where there is one. */
  readonly ownUrl: string | null;
  /** The editor for the player's picture is showing. */
  readonly editing?: boolean;
  readonly sources?: MatArtSources | undefined;
}

function thumbOf(slot: "hero" | "villain", entry: MatEntry, input: MatTilesInput): MatThumb {
  const { art } = entry;
  if (art.kind === "own") return input.ownUrl ? { kind: "art", url: input.ownUrl } : { kind: "add" };
  if (art.kind === "aspect") return { kind: "swatch", hue: art.hue };
  if (art.kind === "quiet") return { kind: "swatch", hue: null };
  const { picture } = matFor(slot, { cardId: art.cardId, scan: null, scenarioId: art.scenarioId }, input.sources);
  if (!picture) return { kind: "swatch", hue: null };
  return {
    kind: "art",
    url: fromSiteRoot(picture.url, document.baseURI),
    focus: picture.focus,
    crop: picture.crop,
  };
}

function tilesOf(
  slot: "hero" | "villain",
  list: readonly MatEntry[],
  chosen: string | null,
  input: MatTilesInput,
): MatTileView[] {
  const { language } = input;
  return list.map((entry) => ({
    id: entry.id,
    name: entry.name[language],
    about: entry.about[language],
    thumb: thumbOf(slot, entry, input),
    selected: entry.id === chosen,
    locked: !isMatOpen(entry, input.who),
    ...(entry.art.kind === "own" ? { open: input.editing === true } : {}),
  }));
}

export const heroTilesOf = (input: MatTilesInput): MatTileView[] =>
  // While it follows the hero, no mat of the list is the chosen one.
  tilesOf("hero", HERO_MATS, input.options.match ? null : input.options.heroMat, input);

export const villainTilesOf = (input: MatTilesInput): MatTileView[] => [
  {
    id: "match",
    name: MATCH_VILLAIN[input.language],
    about: MAT_WORDS[input.language].matchVillainAbout,
    thumb: { kind: "swatch", hue: null },
    selected: input.options.villainMat === "match",
    locked: false,
  },
  ...tilesOf("villain", VILLAIN_MATS, input.options.villainMat, input),
];
