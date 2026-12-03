/**
 * The cost badge a pool card wears over its printed cost: the card's aspect colour (the printed frames' colours that the
 * aspect stamps use) with whichever ink reads on it. A card with no aspect colour (a hero's own card, a resource with
 * none) gets none and the badge keeps its plain ink.
 */
import type { AnyCard, CoreAspect } from "@mc/content";
import { aspectStampOf } from "./aspect-stamp.js";

const ASPECTS: ReadonlySet<string> = new Set(["aggression", "justice", "protection", "leadership", "pool", "basic"]);

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

export interface CostBadge {
  readonly color: string;
  readonly ink: string;
}

export function costBadgeOf(card: AnyCard): CostBadge | null {
  const aspect = "aspect" in card && typeof card.aspect === "string" ? card.aspect : null;
  if (aspect === null || !ASPECTS.has(aspect)) return null;
  const stamp = aspectStampOf(aspect as CoreAspect);
  return { color: css(stamp.fill), ink: css(stamp.ink) };
}
