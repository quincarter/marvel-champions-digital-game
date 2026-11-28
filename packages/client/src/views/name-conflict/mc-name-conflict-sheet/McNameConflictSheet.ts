import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McDialog } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { conflictAnswers } from "../../../components/name-conflict/conflict-answers.js";
import "../../../components/name-conflict/mc-replacement-row/mc-replacement-row.js";
import {
  type NameConflictEvent,
  type NameConflictSheetModel,
} from "../../../components/name-conflict/name-conflict.types.js";
import { NAME_CONFLICT_FEATURE } from "../../../components/name-conflict/name-conflict.feature.js";
import { McNameConflictSheetStyles } from "./mc-name-conflict-sheet.styles.js";

/**
 * # Cards that can't be played (sheet)
 * The overlay both seat screens open when Play or Sign finds a card that cannot enter play beside another seat's hero: an
 * `mc-dialog` over a scrim with a short sheet of the clashes (`mc-answer-row` in its boxed look: Replace, or Keep as a resource) and, once
 * Replace is chosen, the picker of legal replacements (`mc-replacement-row`, the recommended one chosen). The footer has Back
 * and the forward button (Continue in the list, Replace in the picker; dimmed with its reason until it can be pressed), each
 * with its pad glyph. The list scrolls natively. A tap on the scrim presses nothing: this is a decision, left by Back.
 *
 * Needs `@mc/ui` defined. Focus stops: `replace:<n>`, `keep:<n>`, `back`, `continue` in the list; `pick:<card id>`, `cancel`,
 * `confirm` in the picker.
 *
 * @element mc-name-conflict-sheet
 * @prop model - The sheet (`NameConflictSheetModel`); null draws nothing.
 * @fires mc-name-conflict - `NameConflictEvent`.
 */
export class McNameConflictSheet extends LitElement {
  static override styles = [ThemeStyles, McNameConflictSheetStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: NameConflictSheetModel | null;
  readonly #relay = new FeatureRelay<NameConflictEvent>(this, NAME_CONFLICT_FEATURE);

  constructor() {
    super();
    this.model = null;
  }

  /** The list's scrolling box, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  #press(detail: NameConflictEvent) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say(detail);
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const picker = m.mode === "picker";
    return html`<mc-dialog
      .heading=${m.title}
      .width=${680}
      ?tall=${picker}
      @mc-dialog-dismiss=${(e: Event) => e.stopPropagation()}
      @mc-dialog-grab=${(e: Event) => e.preventDefault()}
    >
      <p class="subtitle" slot="intro">${m.subtitle}</p>
      <div class="list">
        ${
          picker
            ? m.noLegal !== null
              ? html`<p class="none">${m.noLegal}</p>`
              : m.candidates.map((card) => html`<mc-replacement-row .model=${card}></mc-replacement-row>`)
            : m.rows.map(
                (row) =>
                  html`<mc-answer-row
                    look="boxed"
                    .heading=${row.line}
                    .detail=${row.statusText}
                    tone=${row.status === "pending" ? "pending" : "done"}
                    .answers=${conflictAnswers(row)}
                  ></mc-answer-row>`,
              )
        }
      </div>
      <div slot="footer" class="foot">
        <mc-hint-button
          kind="secondary"
          data-stop=${picker ? "cancel" : "back"}
          .label=${m.back.label}
          .glyph=${m.back.glyph}
          @mc-press=${this.#press({ type: picker ? "cancel" : "back" })}
        ></mc-hint-button>
        <mc-hint-button
          kind="primary"
          data-stop=${picker ? "confirm" : "continue"}
          .label=${m.forward.label}
          .glyph=${m.forward.glyph}
          ?disabled=${!m.forward.enabled}
          .reason=${m.forward.reason}
          @mc-press=${this.#press({ type: picker ? "confirm" : "continue" })}
        ></mc-hint-button>
      </div>
    </mc-dialog>`;
  }
}
