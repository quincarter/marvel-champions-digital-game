import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { onlineEvent, type OnlineEventDetail } from "../shared/online-events.types.js";
import { ONLINE_FEATURE } from "../shared/online-events.feature.js";
import { McOnlineJoinStyles } from "./mc-online-join.styles.js";
import type { McOnlineJoinProps } from "./mc-online-join.types.js";

/**
 * # Online join
 * "Type the 6-character code..." with the code field (the focus stop `code`) and the Join button (`join`). The field
 * says what was typed (`{ type: "code", text }`: the scene tidies a pasted link or code and puts the field back to what
 * it accepted); Enter in it, or a tap on Join, says `{ type: "join" }`. Both are inert while a room is opening.
 *
 * Needs `@mc/ui` defined (`mc-text-field`, `mc-chip`).
 *
 * @element mc-online-join
 * @attr detail - The paragraph, already translated.
 * @attr value - The code as the scene accepted it.
 * @attr placeholder - What the field says while empty.
 * @attr go-label - The button's words.
 * @attr disabled - The button is inert.
 * @fires mc-online - `{ type: "code", text }` or `{ type: "join" }`.
 */
export class McOnlineJoin extends LitElement implements McOnlineJoinProps {
  static override styles = [ThemeStyles, McOnlineJoinStyles];

  static override properties: PropertyDeclarations = {
    detail: { type: String },
    value: { type: String },
    placeholder: { type: String },
    goLabel: { type: String, attribute: "go-label" },
    disabled: { type: Boolean, reflect: true },
  };

  declare detail: string;
  declare value: string;
  declare placeholder: string;
  declare goLabel: string;
  declare disabled: boolean;

  constructor() {
    super();
    this.detail = "";
    this.value = "";
    this.placeholder = "";
    this.goLabel = "";
    this.disabled = false;
    new FeatureRelay<OnlineEventDetail>(this, ONLINE_FEATURE);
  }

  #typed = (event: CustomEvent<McInputDetail>): void => {
    event.stopPropagation();
    this.dispatchEvent(onlineEvent({ type: "code", text: event.detail.value }));
  };

  #submitted = (event: CustomEvent<McTextSubmitDetail>): void => {
    event.stopPropagation();
    if (!this.disabled) this.dispatchEvent(onlineEvent({ type: "join" }));
  };

  override render() {
    return html`<p>${this.detail}</p>
      <div class="row">
        <mc-text-field
          data-stop="code"
          maxlength="80"
          submits
          .value=${this.value}
          .placeholder=${this.placeholder}
          @mc-input=${this.#typed}
          @mc-submit=${this.#submitted}
        ></mc-text-field>
        <mc-chip
          .stop=${"join"}
          .label=${this.goLabel}
          .action=${{ type: "join" } satisfies OnlineEventDetail}
          ?disabled=${this.disabled}
        ></mc-chip>
      </div>`;
  }
}
