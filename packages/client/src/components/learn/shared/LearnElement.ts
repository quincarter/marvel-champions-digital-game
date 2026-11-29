import type { TermGlossaryDetail, TermTipChangeDetail } from "@mc/ui";
import { FeatureElement } from "../../../dom/feature-element.js";
import { type LearnEventDetail } from "./learn-events.types.js";
import { LEARN_FEATURE } from "./learn-events.feature.js";

/** What a pressed action means to the learning screens (null: nothing). A bare `close` is the bar's ×. */
export function learnDetailOf(action: unknown): LearnEventDetail | null {
  if (action === "close") return { type: "close" };
  if (typeof action === "object" && action !== null && "type" in action) return action as LearnEventDetail;
  return null;
}

/**
 * The base of the learning screens' section elements. The relay turns what the generic controls raise (`mc-pressed`
 * from a chip, row or card, `mc-term-glossary` and `mc-term-tip-change` from the term text) into the one `mc-learn`
 * event: the control knows nothing of the screen. A section that has a plain `mc-button` raises its own with `emit`.
 */
export abstract class LearnElement extends FeatureElement<LearnEventDetail> {
  protected override readonly feature = LEARN_FEATURE;
  protected override readonly pressRelay = {
    detailOf: learnDetailOf,
    also: {
      "mc-term-glossary": (event: Event): LearnEventDetail => ({
        type: "glossary",
        heading: (event as CustomEvent<TermGlossaryDetail>).detail.heading,
      }),
      "mc-term-tip-change": (event: Event): LearnEventDetail => ({
        type: "tip",
        open: (event as CustomEvent<TermTipChangeDetail>).detail.id !== null,
      }),
    },
  };
}
