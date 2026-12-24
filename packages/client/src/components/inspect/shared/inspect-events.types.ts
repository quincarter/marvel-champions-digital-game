/**
 * What the Inspect elements raise: one `mc-inspect-page` event, bubbling and composed, whose detail says what the player
 * pressed. The scene listens on the page element and turns each into an action. One name for all of them so the panel
 * region can hold them back while its scene is not taking input (`GUARDED_EVENTS`).
 */
export const INSPECT_EVENT = "mc-inspect-page";

export type InspectEventDetail =
  /** "Back to <card>": the card a chip led away from (#1679). */
  | { readonly type: "back" }
  /** The Esc / Close button. */
  | { readonly type: "close" }
  /** A tap on the scrim or the card panel: "click anywhere to dismiss". */
  | { readonly type: "dismiss" }
  /** The side toggle (a scheme's other side, an identity's forms). */
  | { readonly type: "side" }
  /** The next (1) or previous (-1) card of the list the sheet was opened from: a swipe or the stepper's arrows (#1498). */
  | { readonly type: "step"; readonly direction: 1 | -1 }
  /** The phone sheet's Full rules text / Collapse. */
  | { readonly type: "expand" }
  /** One of the action buttons (`InspectActionInput.id`): Play it, Use as resource, a choice, an ability. */
  | { readonly type: "action"; readonly id: string }
  /** A keyword chip or definition: opens Rules reference on that term. */
  | { readonly type: "keyword"; readonly id: string }
  /** A card chip (an attachment, the host): opens that card in place. */
  | { readonly type: "card"; readonly id: string }
  /** A card chip that names a card by its card id (a linked card, #1135): opens that card, with no game behind it. */
  | { readonly type: "cardId"; readonly id: string; readonly face?: "flipSide"; readonly side?: number }
  /** The campaign notice's link: opens Rules reference on the rule. */
  | { readonly type: "rules"; readonly query: string };

export type InspectEvent = CustomEvent<InspectEventDetail>;

/** The event for `detail`, ready to dispatch. */
export const inspectEvent = (detail: InspectEventDetail): InspectEvent =>
  new CustomEvent(INSPECT_EVENT, { detail, bubbles: true, composed: true });

/** Says `detail` from `host`: how an element with a button of its own reports its press. */
export function sayInspect(host: HTMLElement, detail: InspectEventDetail): void {
  host.dispatchEvent(inspectEvent(detail));
}

declare global {
  interface HTMLElementEventMap {
    "mc-inspect-page": InspectEvent;
  }
}

declare global {
  interface FeatureEvents {
    [INSPECT_EVENT]: InspectEventDetail;
  }
}
