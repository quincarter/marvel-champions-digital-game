import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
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
 * Where the desktop app can host on the local network (#956), a smaller second chip under the button, `host-lan`
 * ("Host on this network"), with its one-line detail. It is drawn only when `lanLabel` is set, and is refused the
 * moment `disabled` is set, like the main one.
 *
 * Needs `@mc/ui` defined (`mc-chip`).
 *
 * @element mc-online-host
 * @attr detail - The paragraph, already translated.
 * @attr label - The button's words.
 * @attr disabled - The buttons are inert.
 * @attr lan-detail - The LAN line, already translated.
 * @attr lan-label - The LAN button's words; empty draws no LAN button.
 * @fires mc-online - `{ type: "host" }` or `{ type: "host-lan" }`.
 */
export class McOnlineHost extends LitElement implements McOnlineHostProps {
  static override styles = [ThemeStyles, McOnlineHostStyles];

  static override properties: PropertyDeclarations = {
    detail: { type: String },
    label: { type: String },
    disabled: { type: Boolean, reflect: true },
    lanDetail: { type: String, attribute: "lan-detail" },
    lanLabel: { type: String, attribute: "lan-label" },
  };

  declare detail: string;
  declare label: string;
  declare disabled: boolean;
  declare lanDetail: string;
  declare lanLabel: string;

  constructor() {
    super();
    this.detail = "";
    this.label = "";
    this.disabled = false;
    this.lanDetail = "";
    this.lanLabel = "";
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  /** The one host: a press comes here and is refused the moment `disabled` is set (before the chip has redrawn). */
  host(): boolean {
    if (this.disabled) return false;
    this.dispatchEvent(onlineEvent({ type: "host" }));
    return true;
  }

  /** Hosts on this network: refused the moment `disabled` is set, and where there is no LAN button. */
  hostLan(): boolean {
    if (this.disabled || !this.lanLabel) return false;
    this.dispatchEvent(onlineEvent({ type: "host-lan" }));
    return true;
  }

  #pressedLan = (event: Event): void => {
    event.stopPropagation();
    this.hostLan();
  };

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
      ></mc-chip>
      ${
        this.lanLabel
          ? html`<p class="lan">${this.lanDetail}</p>
              <mc-chip
                class="lan"
                .stop=${"host-lan"}
                .label=${this.lanLabel}
                .action=${{ type: "host-lan" } satisfies OnlineEventDetail}
                ?disabled=${this.disabled}
                @mc-pressed=${this.#pressedLan}
              ></mc-chip>`
          : nothing
      }`;
  }
}
