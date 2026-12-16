import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { UNLOCK_SPLASH_FEATURE } from "../unlock-splash.feature.js";
import type { UnlockActionsModel, UnlockSplashEvent } from "../unlock-splash.types.js";
import { McUnlockActionsStyles } from "./mc-unlock-actions.styles.js";

/**
 * # Unlock actions
 * The splash's foot. While the reveal plays it is one quiet control, "Press to skip" (`skip`); at the end it is the two buttons: the
 * big "Continue to <box> ▸" (`continue`, left out when the win opens no box) and the outline "Back to the saga" (`back`). Every
 * control is a focus stop.
 *
 * @element mc-unlock-actions
 * @prop model - `UnlockActionsModel`.
 * @attr done - The reveal is over: the two buttons instead of skip.
 * @fires mc-unlock-splash - `UnlockSplashEvent`.
 */
export class McUnlockActions extends LitElement {
  static override styles = [ThemeStyles, McUnlockActionsStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    done: { type: Boolean, reflect: true },
  };

  declare model: UnlockActionsModel | null;
  declare done: boolean;
  readonly #relay = new FeatureRelay<UnlockSplashEvent>(this, UNLOCK_SPLASH_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.done = false;
  }

  #say(type: UnlockSplashEvent["type"]) {
    return (event: Event): void => {
      // The page also skips on any click: this press is the one that counts.
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    if (!this.done) {
      return html`<button type="button" class="skip" data-stop="skip" @click=${this.#say("skip")}>
        ${m.skip.toLocaleUpperCase()}
      </button>`;
    }
    return html`${
        m.continueLabel
          ? html`<mc-hint-button
              class="continue"
              kind="primary"
              display
              wrap
              data-stop="continue"
              .label=${m.continueLabel.toLocaleUpperCase()}
              .glyph=${m.glyph}
              @mc-press=${this.#say("continue")}
            ></mc-hint-button>`
          : nothing
      }
      <button type="button" class="back" data-stop="back" @click=${this.#say("back")}>
        ${m.back.toLocaleUpperCase()}
      </button>`;
  }
}
