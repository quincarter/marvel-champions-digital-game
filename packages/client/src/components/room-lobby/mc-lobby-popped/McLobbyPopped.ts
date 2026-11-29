import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../mc-lobby-button/mc-lobby-button.js";
import type { LobbyButtonModel, LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import { McLobbyPoppedStyles } from "./mc-lobby-popped.styles.js";

/**
 * # Lobby popped-out chat
 * What the lobby shows while the chat lives in its own window: one line of words and Bring back. The Chat panel and the Chat
 * pill both compose it, so the words, the button and the one command (`mc-room-lobby` `chat` / `bring-back`, from the
 * button's own model) cannot drift between them. `layout` is `panel` (the words and button on the panel) or `card` (the
 * pill's small opaque card).
 *
 * @element mc-lobby-popped
 * @prop text - The words ("Chat is in its own window"), already translated.
 * @prop bringBack - The Bring back button; its `command` is the event.
 * @attr layout - panel | card.
 * @fires mc-room-lobby - `LobbyEvent`.
 */
export class McLobbyPopped extends LitElement {
  static override styles = [ThemeStyles, McLobbyPoppedStyles];

  static override properties: PropertyDeclarations = {
    text: { type: String },
    bringBack: { attribute: false },
    layout: { type: String, reflect: true },
  };

  declare text: string;
  declare bringBack: LobbyButtonModel | null;
  declare layout: "panel" | "card";

  constructor() {
    super();
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
    this.text = "";
    this.bringBack = null;
    this.layout = "panel";
  }

  override render() {
    return html`<div class="popped">
      <p class="words">${this.text}</p>
      ${this.bringBack ? html`<mc-lobby-button .model=${this.bringBack}></mc-lobby-button>` : nothing}
    </div>`;
  }
}
