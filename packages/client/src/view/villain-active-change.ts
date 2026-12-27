/**
 * The active counter moving between villains, worded for the villain phase's own beat on the rail and its row in the
 * recap: "Active villain → Piledriver (Buddy System)". Before this it showed only in the log, so the board's ACTIVE tag
 * jumped to another villain for no reason the rail ever gave.
 */
import type { GameState } from "@mc/engine";
import { t, type MessageKey } from "../i18n/translate.js";
import { cardName } from "./names.js";
import type { ActiveVillainChange } from "./villain-walkthrough.js";

/** Why the counter moved, in a few words; null when the cause is just the card that moved it (named by `via`). */
const REASONS: Record<ActiveVillainChange["reason"], MessageKey | null> = {
  effect: null,
  activeVillainDefeated: "villainPhase.active.activeVillainDefeated",
  focusedScheme: "villainPhase.active.focusedScheme",
  activationOrder: "villainPhase.active.activationOrder",
  noActiveVillain: "villainPhase.active.noActiveVillain",
  nextInRow: "villainPhase.active.nextInRow",
};

export interface ActiveVillainWording {
  /** "Active villain → Piledriver". */
  readonly headline: string;
  /** "Buddy System" (the card that moved it) or "moves along the row"; null when nothing says why. */
  readonly cause: string | null;
  /** A sentence for under the headline: "Moved by Buddy System." / "Moves along the row."; empty with no cause. */
  readonly detail: string;
  /** The headline with the cause in brackets: "Active villain → Piledriver (Buddy System)". */
  readonly line: string;
}

export function activeVillainWording(change: ActiveVillainChange, state: GameState): ActiveVillainWording {
  const headline = t("villainPhase.active.headline", { name: cardName(state, change.to) });
  const reason = REASONS[change.reason];
  const cause = change.via ? cardName(state, change.via) : reason && t(reason);
  const detail = cause
    ? change.via
      ? t("villainPhase.active.movedBy", { name: cause })
      : `${cause.charAt(0).toUpperCase()}${cause.slice(1)}.`
    : "";
  return { headline, cause, detail, line: cause ? `${headline} (${cause})` : headline };
}
