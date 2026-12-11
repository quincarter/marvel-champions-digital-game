import { ThemeStyles } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type OnlineEventDetail } from "../shared/online-events.types.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import { McOnlineNameRowStyles } from "./mc-online-name-row.styles.js";
import type { McOnlineNameRowProps, OnlineRowKind } from "./mc-online-name-row.types.js";

/**
 * # Online name row
 * "Playing as Gareth" with a button to change it (or "Your name" with "Set a name" while none is set). The button is a
 * focus stop, `name`; a tap says `{ type: "name" }`. With `kind="server"` the same row is "Room server: Official" with
 * "Change server", and the stop and the event are `server`. It is dimmed and inert while a room is opening.
 *
 * Needs `@mc/ui` defined (`mc-chip`).
 *
 * @element mc-online-name-row
 * @attr kind - name | server.
 * @attr label - The line, already translated.
 * @attr change-label - The button's words.
 * @attr disabled - The button is inert.
 * @fires mc-online - `{ type: "name" }` or `{ type: "server" }`.
 */
export class McOnlineNameRow extends LitElement implements McOnlineNameRowProps {
  static override styles = [ThemeStyles, McOnlineNameRowStyles];

  static override properties: PropertyDeclarations = {
    kind: { type: String },
    label: { type: String },
    changeLabel: { type: String, attribute: "change-label" },
    disabled: { type: Boolean, reflect: true },
  };

  declare kind: OnlineRowKind;
  declare label: string;
  declare changeLabel: string;
  declare disabled: boolean;

  constructor() {
    super();
    this.kind = "name";
    this.label = "";
    this.changeLabel = "";
    this.disabled = false;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  override render() {
    return html`<span class="who">${this.label}</span>
      <mc-chip
        .stop=${this.kind}
        .label=${this.changeLabel}
        .action=${{ type: this.kind } satisfies OnlineEventDetail}
        ?disabled=${this.disabled}
      ></mc-chip>`;
  }
}
