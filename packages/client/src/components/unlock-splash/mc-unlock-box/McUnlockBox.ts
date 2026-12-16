import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { UNLOCK_STAGE, type UnlockBoxModel } from "../unlock-splash.types.js";
import { McUnlockBoxStyles } from "./mc-unlock-box.styles.js";

/** What the box is doing: shut with its seal, the seal broken, or open. */
export type UnlockBoxState = "sealed" | "cracked" | "open";

/**
 * # Unlock box
 * A campaign box drawn as a comic prop: the box's cover on its front with a flap across the top, shut by a wax seal. The seal
 * is two halves; when the stage reaches `cracked` they break apart and fall, and at `open` the flap swings up on a burst of light.
 * It draws only what `stage` says and decides nothing. `compact` is a second box beside the main one (smaller).
 *
 * @element mc-unlock-box
 * @prop box - `UnlockBoxModel`.
 * @prop kicker - "New campaign", over the name.
 * @attr stage - The reveal's stage (`UNLOCK_STAGE`): 0 sealed, 1 seal cracked, 2 and up open.
 * @attr compact - A smaller, secondary box.
 * @attr calm - Reduced motion: no animation, no transition.
 * @attr state - Reflected from the stage: sealed | cracked | open.
 */
export class McUnlockBox extends LitElement {
  static override styles = [ThemeStyles, McUnlockBoxStyles];

  static override properties: PropertyDeclarations = {
    box: { attribute: false },
    kicker: { type: String },
    stage: { type: Number },
    compact: { type: Boolean, reflect: true },
    calm: { type: Boolean, reflect: true },
    state: { type: String, reflect: true },
  };

  declare box: UnlockBoxModel | null;
  declare kicker: string;
  declare stage: number;
  declare compact: boolean;
  declare calm: boolean;
  declare state: UnlockBoxState;

  constructor() {
    super();
    this.box = null;
    this.kicker = "";
    this.stage = UNLOCK_STAGE.done;
    this.compact = false;
    this.calm = false;
    this.state = "open";
  }

  protected override willUpdate(): void {
    this.state = this.stage >= UNLOCK_STAGE.open ? "open" : this.stage >= UNLOCK_STAGE.cracked ? "cracked" : "sealed";
  }

  override render() {
    const box = this.box;
    if (!box) return nothing;
    return html`<div class="stage">
        <div class="glow" part="glow"></div>
        <div class="rays" aria-hidden="true"></div>
        <div class="crate">
          <div class="front">
            ${
              box.picture
                ? html`<mc-picture-tile .picture=${box.picture} .frame=${0} ground="ink"></mc-picture-tile>`
                : html`<span class="ink-cover">${box.name}</span>`
            }
            <span class="volume">${box.volume.toLocaleUpperCase()}</span>
          </div>
          <div class="inside" aria-hidden="true"></div>
          <div class="flap" aria-hidden="true"></div>
          <div class="seal" aria-hidden="true">
            <span class="half left"></span>
            <span class="half right"></span>
            <span class="crack"></span>
          </div>
        </div>
      </div>
      <p class="name">
        ${this.kicker ? html`<span class="kicker">${this.kicker.toLocaleUpperCase()}</span>` : nothing}
        <span class="title">${box.name}</span>
      </p>`;
  }
}
