import { BaseStyles, type ControlGlyph, tapped } from "@mc/ui";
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
 * "Choose your table": a sample game, one row per layout with its name and sentence, and a button that answers with the
 * picked one. It fills its host: the popup over Title, or a step of the first-launch media flow.
 *
 * **Shown is not picked.** A press on a row (click, Enter, Space, pad A) picks it. Keys or a controller landing on a row
 * only shows its sample game, and when they leave the rows the picked one is shown again. So walking over the other rows
 * on the way to the button changes nothing, and the button always names the pick. A pointer going down on a row shows
 * nothing by itself, so the rows never move under a press, and neither does the focus a finger's tap on the step before
 * gives the row drawn under it.
 *
 * A row presses on its own tap (`tapped`) or on a click with no pointer behind it (Enter, Space, the focus route),
 * never on the click a finger's lift sends, so a swipe's lift over a row does nothing. The picked row carries
 * `data-first-stop`: the control a host's focus starts on.
 *
 * @element mc-table-choice
 * @prop choices - `LayoutChoice[]`; the `selected` one is picked at first (the table the player has).
 * @prop words - `TableChoiceWords`, already translated.
 * @prop backLabel - With words, a Back button is shown.
 * @prop confirmGlyph - The Start glyph on the main button while a controller is in use.
 * @prop backGlyph - The B glyph on Back.
 * @prop touching - Asked as a row takes focus: whether a finger is the input in use (`touchInUse`). A focus then is no
 * look.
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
    touching: { attribute: false },
    reducedMotion: { type: Boolean, attribute: "reduced-motion", reflect: true },
    picked: { state: true },
    looked: { state: true },
  };

  declare choices: readonly LayoutChoice[];
  declare words: TableChoiceWords | null;
  declare backLabel: string;
  declare confirmGlyph: ControlGlyph | undefined;
  declare backGlyph: ControlGlyph | undefined;
  declare touching: () => boolean;
  declare reducedMotion: boolean;
  declare picked: string;
  /** The row focus is on, whose sample game is shown in the pick's place; "" with focus off the rows. */
  declare looked: string;
  /** A pointer is going down on a row: the focus a button takes from it is not a look. */
  #pressing = false;

  constructor() {
    super();
    this.choices = [];
    this.words = null;
    this.backLabel = "";
    this.confirmGlyph = undefined;
    this.backGlyph = undefined;
    this.touching = () => false;
    this.reducedMotion = false;
    this.picked = "";
    this.looked = "";
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("choices") && !this.choices.some((choice) => choice.id === this.picked))
      this.picked = (this.choices.find((choice) => choice.selected) ?? this.choices[0])?.id ?? "";
    if (changed.has("choices") && !this.choices.some((choice) => choice.id === this.looked)) this.looked = "";
  }

  /** The layout whose sample game is up. */
  get #shown(): string {
    return this.looked || this.picked;
  }

  #pick(id: string): void {
    this.picked = id;
    this.looked = "";
  }

  #press(): void {
    this.#pressing = true;
    // The focus a press gives comes with the mousedown itself, before any timer.
    setTimeout(() => (this.#pressing = false), 0);
  }

  /**
   * Whether the focus a row just took was moved by keys or a controller, and so is a look. After a finger's tap on the
   * step before (language Next), this step is drawn on the lift, and the phone's compatibility mousedown that follows
   * focuses the row now under the finger: the touch guard stops that mousedown before it reaches the row, so `#press`
   * never hears it, but not the focus it gives. So the host says which input is in use (`touching`), rather than a
   * glyph (a controller's can be turned off) or `:focus-visible` (a scripted focus after a tap is not).
   */
  #movedByKeyOrPad(): boolean {
    return !this.touching();
  }

  /** The right stick: the page, or the list beside the sample game when that is what scrolls. */
  scrollByPx(dy: number): void {
    for (const part of this.renderRoot.querySelectorAll(".page, .choices")) part.scrollTop += dy;
  }

  #say(detail: TableChoiceDetail): void {
    this.dispatchEvent(new CustomEvent(TABLE_CHOICE_EVENT, { detail, bubbles: true, composed: true }));
  }

  #shot(choice: LayoutChoice, words: TableChoiceWords) {
    const on = choice.id === this.#shown;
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
              ?data-shown=${choice.id === this.#shown}
              ?data-first-stop=${choice.id === this.picked}
              data-stop=${`table:${choice.id}`}
              @mousedown=${() => this.#press()}
              ${tapped(() => this.#pick(choice.id), undefined, { click: true })}
              @focus=${() => {
                if (!this.#pressing && this.#movedByKeyOrPad()) this.looked = choice.id;
              }}
              @blur=${() => (this.looked = "")}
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
