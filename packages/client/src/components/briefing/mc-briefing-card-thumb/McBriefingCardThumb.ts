import { html, nothing, svg, type PropertyDeclarations } from "lit";
import type { PictureSource } from "@mc/ui";
import { BriefingInspectPress } from "../shared/BriefingInspectPress.js";
import { McBriefingCardThumbStyles } from "./mc-briefing-card-thumb.styles.js";
import type { ThumbShape } from "./mc-briefing-card-thumb.types.js";

/**
 * # Briefing card thumb
 * A card as a picture a row or a tile shows: the scan on a parchment ground (a word in its place while it loads or when
 * there is none), an ink frame and, when asked, a magnifier badge. A tap or a hold opens the card in Inspect and answers
 * nothing, so reading a card can never record a choice; on desktop the mouse over it raises the card hover popover
 * (the composed `mc-card-art`, hover only, since this press owns the hold). With no `card` it is the plain frame and presses nothing. Its focus stop is the `stop` it is given, with
 * Inspect for a pad hold. Its size is its owner: set `--thumb-width` or `--thumb-height` (the other follows the shape).
 *
 * @element mc-briefing-card-thumb
 * @prop picture - The scan (`PictureSource`).
 * @prop card - The card it opens in Inspect; none for a plain frame.
 * @attr shape - `portrait` (default) | `landscape` (a scheme) | `square`.
 * @attr badge - Draw the magnifier badge on the picture.
 * @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
 * @fires mc-card-hover - From the `mc-card-art` it draws.
 */
export class McBriefingCardThumb extends BriefingInspectPress {
  static override styles = [McBriefingCardThumbStyles];

  static override properties: PropertyDeclarations = {
    ...BriefingInspectPress.properties,
    picture: { attribute: false },
    shape: { type: String, reflect: true },
    badge: { type: Boolean },
    hoverCardId: { type: String, attribute: "hover-card-id" },
  };

  declare picture: PictureSource | null;
  declare shape: ThumbShape;
  declare badge: boolean;
  /** The card the mouse hover names when this is a plain frame with nothing to open (the confirm step's large card). */
  declare hoverCardId: string;

  constructor() {
    super();
    this.picture = null;
    this.shape = "portrait";
    this.badge = false;
    this.hoverCardId = "";
  }

  override render() {
    return html`<mc-card-art
        hover-only
        card-id=${this.card?.cardId ?? this.hoverCardId}
        .face=${this.card?.face}
        .picture=${this.picture}
        ground="parchment"
        .frame=${2}
      ></mc-card-art>
      ${
        this.badge
          ? html`<span class="badge" aria-hidden="true">
              ${svg`<svg viewBox="0 0 26 26" width="100%" height="100%"><circle cx="11" cy="11" r="5.5" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M15 15 L20 20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`}
            </span>`
          : nothing
      }`;
  }
}
