/** Which mat a side of the table shows: the player's pick where it can be had, else the character's own. */

import type { TableCharacter } from "../table-layout.js";
import { matFor, type MatArtSources } from "./mat-art.js";
import type { MatCrop } from "./mat-bake.js";
import { HERO_MATS, VILLAIN_MATS, isMatOpen, type MatEntry, type MatProgress } from "./mat-catalogue.js";
import type { MatOptions } from "./mat-options.js";
import { inksOf } from "./mat-palette.js";
import type { MatDescription } from "./mats.js";
import type { OwnPicture, OwnPictureFit } from "./own-picture.js";

export interface MatChoice {
  readonly options: MatOptions;
  readonly who: MatProgress;
  /** The player's picture: "loading" while it is first read, null when there is none. */
  readonly own: OwnPicture | "loading" | null;
}

/** The part of a picture a zoom keeps, around its focus and inside its edges, and where the focus falls in that part. */
export function ownCrop({ focus, zoom }: OwnPictureFit): { crop: MatCrop; focus: { x: number; y: number } } {
  const size = 1 / zoom;
  const x = Math.min(1 - size, Math.max(0, focus.x - size / 2));
  const y = Math.min(1 - size, Math.max(0, focus.y - size / 2));
  return {
    crop: { x, y, width: size, height: size },
    focus: { x: (focus.x - x) / size, y: (focus.y - y) / size },
  };
}

function ownMat({ url, version, fit }: OwnPicture): MatDescription {
  return {
    kind: "own",
    id: `own:${version}:${fit.focus.x},${fit.focus.y},${fit.zoom},${fit.darken}`,
    subject: `own:${version}`,
    picture: { url, ...ownCrop(fit) },
    colours: null,
    mood: "bright",
    motif: "none",
    strength: 1,
    darken: fit.darken,
  };
}

/** The mat `entry` stands for, or null when it cannot be drawn now. */
function pickedMat(
  slot: "hero" | "villain",
  entry: MatEntry,
  character: TableCharacter,
  choice: MatChoice,
  sources: MatArtSources | undefined,
): MatDescription | null {
  const { art } = entry;
  if (art.kind === "own") {
    // Bare ground while it is read, rather than a hero's print that is about to be replaced.
    if (choice.own === "loading") return { ...matFor(slot, null, sources), kind: "own" };
    return choice.own && ownMat(choice.own);
  }
  if (art.kind === "quiet") return { ...matFor(slot, null, sources), kind: "quiet" };
  if (art.kind === "aspect") {
    const own = matFor(slot, character, sources);
    if (!own.picture) return null;
    return {
      ...own,
      kind: "named",
      id: `${entry.id}|${own.id}`,
      colours: inksOf(art.hue, 0.7, own.mood),
      motif: art.motif,
    };
  }
  const named = matFor(slot, { cardId: art.cardId, scan: null, scenarioId: art.scenarioId }, sources);
  return named.picture ? { ...named, kind: "named" } : null;
}

export function chosenMat(
  slot: "hero" | "villain",
  character: TableCharacter | null,
  choice: MatChoice,
  sources?: MatArtSources,
): MatDescription {
  const { options, who } = choice;
  const id = slot === "villain" ? options.villainMat : options.match ? null : options.heroMat;
  const list: readonly MatEntry[] = slot === "villain" ? VILLAIN_MATS : HERO_MATS;
  const entry = list.find((mat) => mat.id === id);
  const mat =
    (character && entry && isMatOpen(entry, who) ? pickedMat(slot, entry, character, choice, sources) : null) ??
    matFor(slot, character, sources);
  // Bare ground has no picture to weaken.
  return mat.picture ? { ...mat, strength: options.strength } : mat;
}
