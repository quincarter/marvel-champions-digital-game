import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { ThemeStyles, type McSearchDetail } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import "../mc-identity-tile/mc-identity-tile.js";
import { McIdentityPickerStyles } from "./mc-identity-picker.styles.js";
import type { IdentityPickerModel } from "./mc-identity-picker.types.js";

const stopPress = (event: Event): void => event.stopPropagation();

/**
 * # Identity picker
 * New deck's first step: a hero search over a grid of hero tiles in one native scroller, so it scrolls by drag, wheel and
 * paging, and a swipe over it never picks the hero it lifts over. The search holds the text the screen accepted; what is
 * typed reaches the scene as `identity-search` after the typing pause. A Locked heroes chip (issue #1302) sits at the
 * search's end; dimmed with its reason in a line below when everything is unlocked.
 *
 * Focus stops: `identity-search`, `identity-locked`, then `identity:<id>` per tile.
 *
 * @element mc-identity-picker
 * @prop model - The picker (`IdentityPickerModel`).
 * @fires mc-deck-builder - `identity-search`, `show` `{ key: "hideLocked" }`, `pick-hero`, `hero-inspect`.
 */
export class McIdentityPicker extends BuilderElement {
  static override styles = [ThemeStyles, McIdentityPickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  /** The tiles are press controls whose action is a builder event: the one relay (`FeatureRelay`) says what they carry. */
  protected override readonly pressRelay = { keepUnknown: true };

  declare model: IdentityPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The tile grid's scroller: what the pad's stick and paging move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".grid");
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const locked = model.locked;
    return html`<div class="label">${model.label}</div>
      <div class="finder">
        <mc-search-field
          data-stop="identity-search"
          .value=${model.search.text}
          .placeholder=${model.search.placeholder}
          .clearLabel=${model.search.clearLabel}
          @mc-search=${(event: CustomEvent<McSearchDetail>) => {
            event.stopPropagation();
            this.emit({ type: "identity-search", text: event.detail.value });
          }}
        ></mc-search-field>
        ${
          locked
            ? html`<mc-button
                kind="secondary"
                data-stop="identity-locked"
                .label=${locked.shown ? `✓ ${locked.label}` : locked.label}
                ?selected=${locked.shown}
                ?disabled=${Boolean(locked.unavailable)}
                .reason=${locked.unavailable ?? ""}
                @mc-press=${locked.unavailable ? stopPress : this.send({ type: "show", key: "hideLocked" })}
              ></mc-button>`
            : nothing
        }
      </div>
      ${locked?.unavailable ? html`<div class="reason">${locked.unavailable}</div>` : nothing}
      ${
        model.empty !== null
          ? html`<div class="empty">${model.empty}</div>`
          : html`<div class="grid" style=${styleMap({ "--tile-min": `${model.tileMin}px` })}>
              ${repeat(
                model.tiles,
                (tile) => tile.id,
                (tile) => html`<mc-identity-tile .model=${tile}></mc-identity-tile>`,
              )}
            </div>`
      }`;
  }
}
