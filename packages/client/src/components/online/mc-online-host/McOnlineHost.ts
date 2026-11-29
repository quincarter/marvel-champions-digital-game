import { ThemeStyles } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { onlineEvent, type OnlineEventDetail } from "../shared/online-events.types.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import { McOnlineHostStyles } from "./mc-online-host.styles.js";
import type { McOnlineHostProps } from "./mc-online-host.types.js";

/**
 * # Online host
 * "Set up a table and invite others..." and the big Host a room button (the focus stop `host`; "Connecting..." while the
 * room opens). A tap says `{ type: "host" }`; it is dimmed and inert while a room is opening.
 *
 * Needs `@mc/ui` defined (`mc-chip`).
 *
 * @element mc-online-host
 * @attr detail - The paragraph, already translated.
 * @attr label - The button's words.
 * @attr disabled - The button is inert.
 * @fires mc-online - `{ type: "host" }`.
 */
export class McOnlineHost extends LitElement implements McOnlineHostProps {
  static override styles = [ThemeStyles, McOnlineHostStyles];

  static override properties: PropertyDeclarations = {
    detail: { type: String },
    label: { type: String },
    disabled: { type: Boolean, reflect: true },
  };

  declare detail: string;
  declare label: string;
  declare disabled: boolean;

  constructor() {
    super();
    this.detail = "";
    this.label = "";
    this.disabled = false;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  /** The one host: a press comes here and is refused the moment `disabled` is set (before the chip has redrawn). */
  host(): boolean {
    if (this.disabled) return false;
    this.dispatchEvent(onlineEvent({ type: "host" }));
    return true;
  }

  // The chip's own press is taken here (never relayed by the section), so the parent's current state decides.
  #pressed = (event: Event): void => {
    event.stopPropagation();
    this.host();
  };

  override render() {
    return html`<p>${this.detail}</p>
      <mc-chip
        class="primary"
        .stop=${"host"}
        .label=${this.label}
        .action=${{ type: "host" } satisfies OnlineEventDetail}
        ?disabled=${this.disabled}
        @mc-pressed=${this.#pressed}
      ></mc-chip>`;
  }
}
