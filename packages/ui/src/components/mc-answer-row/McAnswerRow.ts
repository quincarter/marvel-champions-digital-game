import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { watchCard } from "../../shared/card-events.js";
import type { PictureSource } from "../../shared/picture.types.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../controls/mc-chip/mc-chip.js";
import "../mc-picture-tile/mc-picture-tile.js";
import { McAnswerRowStyles } from "./mc-answer-row.styles.js";
import type { McAnswerChip, McAnswerRowLook, McAnswerRowProps, McAnswerRowTone } from "./mc-answer-row.types.js";

/**
 * # Answer row
 * A block of words with the chips that answer it: a bold heading, a line under it, an optional note, and a row or column
 * of chips (`mc-chip`). A tap on a chip raises `mc-pressed` with the `action` its model gave (the screen relay turns it
 * into its own event); the state of a chip is its words and fill, never colour alone.
 *
 * - **plain** (default): no frame. A table of a pod: its status, its info line and a Watch or Drop table button stacked.
 * - **boxed**: a parchment card with an ink frame. A name clash: the line saying which card and why, what has been
 *   answered so far in words (`tone="done"` is ticked green), and the answers side by side, equal width.
 * - **card**: a card picture (`picture`, 56x78) beside the heading and detail, the `note` under it, the chips stacked.
 *   With a `cardId` a mouse over the picture opens the card popover and a hold inspects (`watchCard`).
 *
 * Every word is passed in, already translated. Needs nothing else defined.
 *
 * @element mc-answer-row
 * @attr heading - The bold first line.
 * @attr detail - The line under it.
 * @attr tone - pending (default) | done: the detail reports an answer given (boxed look).
 * @attr note - A line between the words and the chips (the card look: why no hero can).
 * @attr look - plain (default) | boxed | card.
 * @attr card-id - The card the picture stands for (card look).
 * @prop picture - The picture (`PictureSource`, card look).
 * @prop answers - The chips (`McAnswerChip`).
 * @fires mc-pressed - `PressDetail`, from a chip, with its `action`.
 * @fires mc-card-hover - See `watchCard`.
 * @fires mc-card-hover-end - See `watchCard`.
 * @fires mc-card-inspect - See `watchCard`.
 * @cssprop --chip-size - The chips' lettering (13px).
 */
export class McAnswerRow extends LitElement implements McAnswerRowProps {
  static override styles = [ThemeStyles, McAnswerRowStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    detail: { type: String },
    tone: { type: String, reflect: true },
    note: { type: String },
    look: { type: String, reflect: true },
    picture: { attribute: false },
    cardId: { type: String, attribute: "card-id" },
    answers: { attribute: false },
  };

  declare heading: string;
  declare detail: string;
  declare tone: McAnswerRowTone;
  declare note: string;
  declare look: McAnswerRowLook;
  declare picture: PictureSource | null;
  declare cardId: string;
  declare answers: readonly McAnswerChip[];
  #watched: HTMLElement | null = null;
  #unwatch: (() => void) | null = null;

  constructor() {
    super();
    this.heading = "";
    this.detail = "";
    this.tone = "pending";
    this.note = "";
    this.look = "plain";
    this.picture = null;
    this.cardId = "";
    this.answers = [];
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#watched = null;
  }

  protected override updated(): void {
    const art = this.renderRoot.querySelector<HTMLElement>(".art");
    if (art === this.#watched) return;
    this.#unwatch?.();
    this.#watched = art;
    // Read when the mouse arrives, so a re-render that changes the card needs no rebinding.
    this.#unwatch = art
      ? watchCard(art, () => (this.cardId ? { cardId: this.cardId, face: { kind: "front" } } : null))
      : null;
  }

  override render() {
    return html`<div class="head">
        ${
          this.picture
            ? html`<div class="art"><mc-picture-tile .picture=${this.picture}></mc-picture-tile></div>`
            : nothing
        }
        <div class="words">
          <div class="heading">${this.heading}</div>
          ${this.detail ? html`<div class="detail" data-tone=${this.tone}>${this.detail}</div>` : nothing}
        </div>
      </div>
      ${this.note ? html`<p class="note">${this.note}</p>` : nothing}
      ${
        this.answers.length > 0
          ? html`<div class="answers">
              ${this.answers.map(
                (chip) =>
                  html`<mc-chip
                    class=${chip.tone ?? nothing}
                    data-stop=${chip.stop}
                    .label=${chip.label}
                    ?selected=${chip.selected === true}
                    ?disabled=${chip.disabled === true}
                    .action=${chip.action}
                  ></mc-chip>`,
              )}
            </div>`
          : nothing
      }`;
  }
}
