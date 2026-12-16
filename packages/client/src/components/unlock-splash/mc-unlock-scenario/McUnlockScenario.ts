import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { UnlockScenarioModel } from "../unlock-splash.types.js";
import { McUnlockScenarioStyles } from "./mc-unlock-scenario.styles.js";

/**
 * # Unlock scenario
 * One scenario the win opened: the villain's picture in an ink frame with the scenario's name on a plate across its foot. The
 * reveal belongs to the `mc-unlock-shelf` that holds it. It has no card hover (a scenario is not one card).
 *
 * @element mc-unlock-scenario
 * @prop scenario - `UnlockScenarioModel`.
 */
export class McUnlockScenario extends LitElement {
  static override styles = [ThemeStyles, McUnlockScenarioStyles];

  static override properties: PropertyDeclarations = {
    scenario: { attribute: false },
  };

  declare scenario: UnlockScenarioModel | null;

  constructor() {
    super();
    this.scenario = null;
  }

  override render() {
    const scenario = this.scenario;
    if (!scenario) return nothing;
    return html`<div class="face">
      <mc-picture-tile
        .picture=${scenario.picture}
        .missing=${scenario.name}
        .frame=${0}
        ground="ink"
      ></mc-picture-tile>
      <p class="name">${scenario.name}</p>
    </div>`;
  }
}
