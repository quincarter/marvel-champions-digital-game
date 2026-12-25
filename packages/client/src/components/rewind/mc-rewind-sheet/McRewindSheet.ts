import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";
import { REWIND_FEATURE } from "../rewind.feature.js";
import type { RewindEvent, RewindSheetModel } from "../rewind.types.js";
import { McRewindSheetStyles } from "./mc-rewind-sheet.styles.js";

/**
 * # Rewind sheet
 * What the lost issue says and the ways forward: a yellow tag tilted two degrees ("No. That's not how it happened."), the headline in
 * Bangers, the intro, the box of KEPT / REDO / GONE rows (each led by its word) and the buttons: the one big button (Rewind, Back to
 * Campaign Setup, or for a lost campaign Back to the saga), Rewind with the same hands, and Edit decks beside Shelve. Every button is a
 * focus stop (`rewind` or `saga`, `same-hands`, `edit-decks`, `shelve`).
 *
 * @element mc-rewind-sheet
 * @prop model - `RewindSheetModel`.
 * @fires mc-rewind - `RewindEvent`.
 */
export class McRewindSheet extends LitElement {
  static override styles = [ThemeStyles, EntranceStyles, McRewindSheetStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: RewindSheetModel | null;
  readonly #relay = new FeatureRelay<RewindEvent>(this, REWIND_FEATURE);

  constructor() {
    super();
    this.model = null;
  }

  #say(type: RewindEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<p class="tag"><span>${m.tag.toLocaleUpperCase()}</span></p>
      <h1>${m.headline}</h1>
      <p class="body">${m.body}</p>
      ${
        m.rows.length > 0
          ? html`<ul class="box mc-enter-rows">
              ${repeat(
                m.rows,
                (row) => row.key,
                (row) =>
                  html`<li>
                    <span class="label ${row.tone}">${row.label.toLocaleUpperCase()}</span>
                    <span class="text">${row.text}</span>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
      <mc-hint-button
        class="primary"
        kind="primary"
        display
        data-stop=${m.primary.stop}
        .label=${m.primary.label.toLocaleUpperCase()}
        .glyph=${m.primary.glyph}
        @mc-press=${this.#say(m.primary.stop)}
      ></mc-hint-button>
      ${
        m.same
          ? html`<mc-button
              class="same"
              kind="onInk"
              display
              data-stop="same-hands"
              .label=${m.same.label.toLocaleUpperCase()}
              @mc-press=${this.#say("same-hands")}
            ></mc-button>`
          : nothing
      }
      ${
        m.edit || m.shelve
          ? html`<div class="pair">
              ${
                m.edit
                  ? html`<mc-button
                      kind="onInk"
                      display
                      data-stop="edit-decks"
                      .label=${m.edit.label.toLocaleUpperCase()}
                      @mc-press=${this.#say("edit-decks")}
                    ></mc-button>`
                  : nothing
              }
              ${
                m.shelve
                  ? html`<mc-button
                      class="shelve"
                      kind="onInk"
                      display
                      data-stop="shelve"
                      .label=${m.shelve.label.toLocaleUpperCase()}
                      @mc-press=${this.#say("saga")}
                    ></mc-button>`
                  : nothing
              }
            </div>`
          : nothing
      }`;
  }
}
