import { ThemeStyles } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { onlineEvent, type OnlineEventDetail } from "../shared/online-events.types.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import { McOnlineSeatStyles } from "./mc-online-seat.styles.js";
import type { McOnlineSeatProps } from "./mc-online-seat.types.js";

/**
 * # Online seat
 * "You have a seat in room ABC123" and the Continue here button (the focus stop `continue`): the player's seat from
 * another of their devices, offered on Play online (#886, docs/seat-moves.md). A tap says `{ type: "continue", target }`;
 * it is dimmed and inert while a room is opening.
 *
 * Needs `@mc/ui` defined (`mc-chip`).
 *
 * @element mc-online-seat
 * @attr heading - The title, already translated.
 * @attr detail - The paragraph, already translated.
 * @attr label - The button's words.
 * @attr target - The room's code.
 * @attr disabled - The button is inert.
 * @fires mc-online - `{ type: "continue", target }`.
 */
export class McOnlineSeat extends LitElement implements McOnlineSeatProps {
  static override styles = [ThemeStyles, McOnlineSeatStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    detail: { type: String },
    label: { type: String },
    target: { type: String },
    disabled: { type: Boolean, reflect: true },
  };

  declare heading: string;
  declare detail: string;
  declare label: string;
  declare target: string;
  declare disabled: boolean;

  constructor() {
    super();
    this.heading = "";
    this.detail = "";
    this.label = "";
    this.target = "";
    this.disabled = false;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  /** The one continue: refused the moment `disabled` is set (before the chip has redrawn). */
  continueHere(): boolean {
    if (this.disabled || this.target === "") return false;
    this.dispatchEvent(onlineEvent({ type: "continue", target: this.target }));
    return true;
  }

  #pressed = (event: Event): void => {
    event.stopPropagation();
    this.continueHere();
  };

  override render() {
    return html`<h2>${this.heading}</h2>
      <p>${this.detail}</p>
      <mc-chip
        class="primary"
        .stop=${"continue"}
        .label=${this.label}
        .action=${{ type: "continue", target: this.target } satisfies OnlineEventDetail}
        ?disabled=${this.disabled}
        @mc-pressed=${this.#pressed}
      ></mc-chip>`;
  }
}
