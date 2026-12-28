import { BaseStyles, type ControlGlyph } from "@mc/ui";
import { html, LitElement, nothing, svg, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { LAYOUT_PICTURE } from "../../../table-layouts/table-layout.js";
import type { TableChoiceWords } from "../../../view/table-choice.js";
import type { LayoutChoice } from "../../../view/table-view-model.js";
import { withGlyph } from "../../media-setup/media-glyph.js";
import { McTableChoiceStyles } from "./mc-table-choice.styles.js";
import { TABLE_CHOICE_EVENT, type TableChoiceDetail } from "./mc-table-choice.types.js";

/**
 * # Table choice
 * "Choose your table": a sample game on the layout picked, one row per layout with its name and sentence, and a button
 * that answers with it. Picking a row, or landing on it by keys or controller, only shows it; nothing is chosen until
 * the button. It fills its host: the popup over Title, or a step of the first-launch media flow.
 *
 * Every row is a native button, so a press is a press and release on it and a swipe's lift does nothing.
 *
 * @element mc-table-choice
 * @prop choices - `LayoutChoice[]`; the `selected` one is shown first (the table the player has).
 * @prop words - `TableChoiceWords`, already translated.
 * @prop backLabel - With words, a Back button is shown.
 * @prop confirmGlyph - The Start glyph on the main button while a controller is in use.
 * @prop backGlyph - The B glyph on Back.
 * @attr reduced-motion - The pictures swap with no fade.
 * @fires mc-table-choice - `TableChoiceDetail`.
 */
export class McTableChoice extends LitElement {
  static override styles = [BaseStyles, McTableChoiceStyles];

  static override properties: PropertyDeclarations = {
    choices: { attribute: false },
    words: { attribute: false },
    backLabel: { type: String, attribute: "back-label" },
    confirmGlyph: { attribute: false },
    backGlyph: { attribute: false },
    reducedMotion: { type: Boolean, attribute: "reduced-motion", reflect: true },
    picked: { state: true },
  };

  declare choices: readonly LayoutChoice[];
  declare words: TableChoiceWords | null;
  declare backLabel: string;
  declare confirmGlyph: ControlGlyph | undefined;
  declare backGlyph: ControlGlyph | undefined;
  declare reducedMotion: boolean;
  declare picked: string;

  constructor() {
    super();
    this.choices = [];
    this.words = null;
    this.backLabel = "";
    this.confirmGlyph = undefined;
    this.backGlyph = undefined;
    this.reducedMotion = false;
    this.picked = "";
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("choices") && !this.choices.some((choice) => choice.id === this.picked))
      this.picked = (this.choices.find((choice) => choice.selected) ?? this.choices[0])?.id ?? "";
  }

  /** The right stick: the page, or the list beside the sample game when that is what scrolls. */
  scrollByPx(dy: number): void {
    for (const part of this.renderRoot.querySelectorAll(".page, .choices")) part.scrollTop += dy;
  }

  #say(detail: TableChoiceDetail): void {
    this.dispatchEvent(new CustomEvent(TABLE_CHOICE_EVENT, { detail, bubbles: true, composed: true }));
  }

  #shot(choice: LayoutChoice, words: TableChoiceWords) {
    const on = choice.id === this.picked;
    return html`<div class="shot" ?data-on=${on} aria-hidden=${on ? "false" : "true"}>
      ${
        choice.pictures
          ? html`<picture>
              <source media="(orientation: portrait)" srcset=${choice.pictures.tall} />
              <img src=${choice.pictures.wide} alt=${words.preview(choice.name)} decoding="async" draggable="false" />
            </picture>`
          : html`<svg
              viewBox="0 0 ${LAYOUT_PICTURE.width} ${LAYOUT_PICTURE.height}"
              role="img"
              aria-label=${words.preview(choice.name)}
            >
              ${choice.picture.map((shape) => svg`<path class=${shape.fill} d=${shape.d}></path>`)}
            </svg>`
      }
    </div>`;
  }

  override render() {
    const { words } = this;
    const picked = this.choices.find((choice) => choice.id === this.picked);
    if (!words || !picked) return nothing;
    return html`<div class="page" role="dialog" aria-modal="true" aria-labelledby="title">
      <header>
        <h1 id="title">${words.title}</h1>
        <p>${words.message}</p>
      </header>
      <div class="demo">
        ${repeat(
          this.choices,
          (c) => c.id,
          (choice) => this.#shot(choice, words),
        )}
      </div>
      <div class="choices" role="radiogroup" aria-labelledby="title">
        ${repeat(
          this.choices,
          (choice) => choice.id,
          (choice) =>
            html`<button
              type="button"
              class="choice"
              role="radio"
              aria-checked=${choice.id === this.picked ? "true" : "false"}
              data-stop=${`table:${choice.id}`}
              @click=${() => (this.picked = choice.id)}
              @focus=${() => (this.picked = choice.id)}
            >
              <span class="name">${choice.name}</span>
              <span class="about">${choice.about}</span>
            </button>`,
        )}
      </div>
      <footer>
        <p>${words.hint}</p>
        <div class="buttons">
          ${
            this.backLabel
              ? withGlyph(
                  this.backGlyph,
                  html`<mc-button
                    class="back"
                    data-stop="back"
                    .label=${this.backLabel}
                    @mc-press=${() => this.#say({ type: "back" })}
                  ></mc-button>`,
                )
              : nothing
          }
          ${withGlyph(
            this.confirmGlyph,
            html`<mc-button
              class="use"
              kind="primary"
              display
              data-stop="next"
              .label=${words.use(picked.name)}
              @mc-press=${() => this.#say({ type: "use", id: picked.id })}
            ></mc-button>`,
          )}
        </div>
      </footer>
    </div>`;
  }
}
