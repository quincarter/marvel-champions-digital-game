import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { switchRow } from "../../../dom/switch-row.js";
import type { UnlocksEventDetail, UnlocksSwitchInput } from "../unlocks.types.js";
import { UNLOCKS_FEATURE } from "../unlocks.feature.js";
import { McUnlocksSwitchesStyles } from "./mc-unlocks-switches.styles.js";

/**
 * # Unlocks switches
 * The switches above the list: "Unlock everything" (stop `row:all`), "Free picks" (`row:free`, issue #1302) and the print-and-play opt-in (stop `row:pnp`),
 * each an `mc-switch-row`.
 *
 * @element mc-unlocks-switches
 * @prop all - `UnlocksSwitchInput`.
 * @prop freePicks - `UnlocksSwitchInput`.
 * @prop printAndPlay - `UnlocksSwitchInput`.
 * @fires mc-unlocks - `{ type: "all" }`, `{ type: "free" }` or `{ type: "pnp" }`.
 */
export class McUnlocksSwitches extends LitElement {
  static override styles = [McUnlocksSwitchesStyles];

  static override properties: PropertyDeclarations = {
    all: { attribute: false },
    freePicks: { attribute: false },
    printAndPlay: { attribute: false },
  };

  declare all: UnlocksSwitchInput | null;
  declare freePicks: UnlocksSwitchInput | null;
  declare printAndPlay: UnlocksSwitchInput | null;

  constructor() {
    super();
    this.all = null;
    this.freePicks = null;
    this.printAndPlay = null;
    new FeatureRelay<UnlocksEventDetail>(this, UNLOCKS_FEATURE);
  }

  #row(stop: string, input: UnlocksSwitchInput | null, action: UnlocksEventDetail) {
    if (!input) return nothing;
    return switchRow({
      stop,
      title: input.title,
      detail: input.detail,
      state: input.state,
      on: input.on,
      mode: input.unavailable ? "unavailable" : "editable",
      action,
    });
  }

  override render() {
    return html`${this.#row("row:all", this.all, { type: "all" })}${this.#row("row:free", this.freePicks, { type: "free" })}${this.#row("row:pnp", this.printAndPlay, { type: "pnp" })}`;
  }
}
