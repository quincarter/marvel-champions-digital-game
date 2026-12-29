/**
 * What the player chose for this layout, read from and written to `Settings.layoutOptions`. How their own picture sits
 * is kept with the picture (`own-picture.ts`), which stays on the device.
 */

import { layoutOptionsOf, withLayoutOptions, type Settings } from "../../settings.js";
import { HERO_MATS, VILLAIN_MATS, type HeroMatId, type VillainMatId } from "./mat-catalogue.js";
import { schemeSideOf, type SchemeSide } from "./mat-side.js";
import { DEFAULT_STRENGTH } from "./mats.js";

/** This layout's folder name and its key in the list. */
const LAYOUT_ID = "playmat";

export interface MatOptions {
  /** The hero's mat follows the hero being played; `heroMat` is set aside while it does. */
  readonly match: boolean;
  readonly heroMat: HeroMatId | null;
  readonly villainMat: VillainMatId | "match";
  /** How strongly a mat's picture prints, 0..1. */
  readonly strength: number;
  /** The mats roll out as a game starts. */
  readonly rollOut: boolean;
  /** Which side of the villain's mat the main and side schemes lie on (`mat-side.ts`). */
  readonly schemes: SchemeSide;
}

export const DEFAULT_MAT_OPTIONS: MatOptions = {
  match: true,
  heroMat: null,
  villainMat: "match",
  strength: DEFAULT_STRENGTH,
  rollOut: true,
  schemes: "left",
};

const within = (value: unknown, low: number, high: number, otherwise: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : otherwise;

const flag = (value: unknown, otherwise: boolean): boolean => (typeof value === "boolean" ? value : otherwise);

export function matOptionsOf(settings: Pick<Settings, "layoutOptions">): MatOptions {
  const stored = layoutOptionsOf(settings, LAYOUT_ID);
  const fallback = DEFAULT_MAT_OPTIONS;
  return {
    match: flag(stored["match"], fallback.match),
    heroMat: HERO_MATS.find((mat) => mat.id === stored["heroMat"])?.id ?? null,
    villainMat: VILLAIN_MATS.find((mat) => mat.id === stored["villainMat"])?.id ?? "match",
    strength: within(stored["strength"], 0, 1, fallback.strength),
    rollOut: flag(stored["rollOut"], fallback.rollOut),
    schemes: schemeSideOf(stored),
  };
}

/** `settings` with these options changed; assign it to `appSession().settings` to save it and redraw the table. */
export const withMatOptions = (settings: Settings, patch: Partial<MatOptions>): Settings =>
  withLayoutOptions(settings, LAYOUT_ID, { ...patch });
