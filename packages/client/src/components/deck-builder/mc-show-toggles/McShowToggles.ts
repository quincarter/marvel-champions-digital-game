import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McShowTogglesStyles } from "./mc-show-toggles.styles.js";
import type { ShowTogglesModel } from "./mc-show-toggles.types.js";

const stopPress = (event: Event): void => event.stopPropagation();

/**
 * # Show toggles
 * The Hero, Basic and Locked switches (issues #977, benpap24, and #1302): each one on shows that kind of card in the pool,
 * off hides it, so an aspect with Hero and Basic off lists that aspect's cards alone. Locked hides cards from packs the
 * player has not unlocked; when everything is unlocked it is dimmed and says why, in a line under the chips. Plain chips, filled while on with a tick ("a tinted Basic chip read
 * as on either way"). Inline, the word, the chips and the pool's card count share one row.
 *
 * Focus stops: `type:show-hero`, `type:show-basic`, `type:show-locked` (a dimmed chip keeps its stop).
 *
 * @element mc-show-toggles
 * @prop model - The switches (`ShowTogglesModel`).
 * @attr inline - One row with the card count at its end (the desktop's pool column).
 * @fires mc-deck-builder - `show` `{ key }`.
 */
export class McShowToggles extends BuilderElement {
  static override styles = [ThemeStyles, McShowTogglesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    inline: { type: Boolean, reflect: true },
  };

  declare model: ShowTogglesModel | null;
  declare inline: boolean;

  constructor() {
    super();
    this.model = null;
    this.inline = false;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<div class="row">
        <div class="label">${model.label}</div>
        <div class="chips">
          ${repeat(
            model.toggles,
            (toggle) => toggle.id,
            (toggle) =>
              html`<mc-button
                kind="secondary"
                data-stop=${`type:${toggle.id}`}
                .label=${toggle.shown ? `✓ ${toggle.label}` : toggle.label}
                ?selected=${toggle.shown}
                ?disabled=${Boolean(toggle.unavailable)}
                .reason=${toggle.unavailable ?? ""}
                @mc-press=${toggle.unavailable ? stopPress : this.send({ type: "show", key: toggle.key })}
              ></mc-button>`,
          )}
        </div>
        ${this.inline ? html`<span class="count">${model.count}</span>` : nothing}
      </div>
      ${repeat(
        model.toggles.filter((toggle) => toggle.unavailable),
        (toggle) => toggle.id,
        (toggle) => html`<div class="reason">${toggle.unavailable}</div>`,
      )}`;
  }
}
