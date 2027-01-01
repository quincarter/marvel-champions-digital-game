import { html, LitElement, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BaseStyles, type ControlGlyph, tapped } from "@mc/ui";
import { withGlyph } from "../media-glyph.js";
import { MediaStepStyles } from "../media-setup.styles.js";
import { MEDIA_NEXT_EVENT, MEDIA_PICK_EVENT, type MediaLanguageOption } from "../media-setup.types.js";
import { McMediaLanguageStyles } from "./mc-media-language.styles.js";

/**
 * # Media setup: language
 * The first step: pick the language of the menus and the cards. A pick says `mc-media-pick` at once, so the page can
 * switch the app's text before the next step; Continue says `mc-media-next`. Every word is passed in, already translated.
 *
 * @element mc-media-language
 * @prop options - The languages, each with its own name and a line of what it gives.
 * @prop picked - The id of the language chosen now.
 * @fires mc-media-pick - `detail`: the language id.
 * @fires mc-media-next - Continue was pressed.
 */
export class McMediaLanguage extends LitElement {
  static override styles = [BaseStyles, MediaStepStyles, McMediaLanguageStyles];

  static override properties: PropertyDeclarations = {
    kicker: { type: String },
    heading: { type: String },
    body: { type: String },
    later: { type: String },
    cta: { type: String },
    confirmGlyph: { attribute: false },
    options: { attribute: false },
    picked: { type: String },
  };

  declare kicker: string;
  declare heading: string;
  declare body: string;
  declare later: string;
  declare cta: string;
  declare confirmGlyph: ControlGlyph | undefined;
  declare options: readonly MediaLanguageOption[];
  declare picked: string;

  constructor() {
    super();
    this.kicker = "";
    this.heading = "";
    this.body = "";
    this.later = "";
    this.cta = "";
    this.confirmGlyph = undefined;
    this.options = [];
    this.picked = "";
  }

  readonly #pick = (id: string): void => {
    this.dispatchEvent(new CustomEvent<string>(MEDIA_PICK_EVENT, { detail: id, bubbles: true, composed: true }));
  };

  readonly #next = (): void => {
    this.dispatchEvent(new CustomEvent(MEDIA_NEXT_EVENT, { bubbles: true, composed: true }));
  };

  override render() {
    return html`<mc-media-frame>
      <div class="content">
        <span class="kicker">${this.kicker}</span>
        <h1>${this.heading}</h1>
        <p>${this.body}</p>
        <div class="options" role="radiogroup" aria-label=${this.heading}>
          ${repeat(
            this.options,
            ({ id }) => id,
            (option) =>
              html`<button
                class="option"
                role="radio"
                aria-checked=${option.id === this.picked ? "true" : "false"}
                data-stop=${`language:${option.id}`}
                ${tapped(() => this.#pick(option.id), undefined, { click: true })}
              >
                <span class="text">
                  <span class="name">${option.name}</span>
                  <span class="sub">${option.sub}</span>
                </span>
                <span class="mark" aria-hidden="true">${option.id === this.picked ? "✓" : ""}</span>
              </button>`,
          )}
        </div>
        <p class="small">${this.later}</p>
      </div>
      <div slot="foot" class="actions">
        ${withGlyph(
          this.confirmGlyph,
          html`<button class="cta" data-stop="next" ${tapped(this.#next, undefined, { click: true })}>
            ${this.cta} ▸
          </button>`,
        )}
      </div>
    </mc-media-frame>`;
  }
}
