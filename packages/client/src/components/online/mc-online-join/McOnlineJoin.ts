import { ThemeStyles, type McInputDetail, type McTextField, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { MAX_JOIN_INPUT_LENGTH } from "../../../view/room-join-input.js";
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

  /** The code field, for the scene's `restoreValue`, its caret and the pad's way out of it (the page delegates here). */
  get field(): McTextField | null {
    return this.renderRoot.querySelector<McTextField>("mc-text-field");
  }

  #typed = (event: CustomEvent<McInputDetail>): void => {
    event.stopPropagation();
    // Inert while a room opens: the field is disabled, and a stray edit is put back rather than reported.
    if (this.disabled) {
      this.field?.restoreValue(this.value);
      return;
    }
    this.dispatchEvent(onlineEvent({ type: "code", text: event.detail.value }));
  };

  /** The one join: Enter and the Join chip both come here, and both are refused the moment `disabled` is set (before a redraw). */
  join(): boolean {
    if (this.disabled) return false;
    this.dispatchEvent(onlineEvent({ type: "join" }));
    return true;
  }

  #submitted = (event: CustomEvent<McTextSubmitDetail>): void => {
    event.stopPropagation();
    this.join();
  };

  // The chip's own press is taken here (never relayed by the section), so it meets the same guard as Enter.
  #pressed = (event: Event): void => {
    event.stopPropagation();
    this.join();
  };

  override render() {
    return html`<p>${this.detail}</p>
      <div class="row">
        <mc-text-field
          data-stop="code"
          maxlength=${MAX_JOIN_INPUT_LENGTH}
          submits
          ?disabled=${this.disabled}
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
          @mc-pressed=${this.#pressed}
        ></mc-chip>
      </div>`;
  }
}
