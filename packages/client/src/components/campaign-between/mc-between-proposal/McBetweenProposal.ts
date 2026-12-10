import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BetweenElement } from "../shared/BetweenElement.js";
import { BetweenTextStyles } from "../shared/between.styles.js";
import type { BetweenProposalModel } from "../campaign-between.types.js";
import { McBetweenProposalStyles } from "./mc-between-proposal.styles.js";

/**
 * # Between scenarios proposal
 * A question for the whole group: the printed text, the answers (the host's proposed pick framed), what the host has proposed in
 * words, and each hero's Fine or Wait. My own Fine and Wait are the two buttons; they only say how I feel, and the host decides when
 * the proposal locks. Once it is locked the buttons go and the pick is final.
 *
 * @element mc-between-proposal
 * @prop model - `BetweenProposalModel`.
 * @fires mc-campaign-between - `{ type: "mark", key, mark }`.
 */
export class McBetweenProposal extends BetweenElement {
  static override styles = [BetweenTextStyles, McBetweenProposalStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: BetweenProposalModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #mark(key: string, mark: "fine" | "wait") {
    return (event: Event) => {
      event.stopPropagation();
      this.emit({ type: "mark", key, mark });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<p class="body text">${m.text}</p>
      ${m.citation ? html`<p class="note cite">${m.citation}</p>` : nothing}
      <div class="options">
        ${repeat(
          m.options,
          (option) => option.id,
          (option) => html`<mc-between-option .model=${option}></mc-between-option>`,
        )}
      </div>
      <p class="label line">${m.line}${m.locked ? html` <span class="locked">${m.locked}</span>` : nothing}</p>
      <ul class="marks">
        ${m.marks.map(
          (mark) => html`<li class="body" data-mark=${mark.mark ?? "none"}><b>${mark.hero}</b> ${mark.words}</li>`,
        )}
      </ul>
      ${
        m.mine
          ? html`<div class="buttons">
              <mc-button
                kind="onInk"
                display
                data-stop=${m.mine.fine.stop}
                .label=${m.mine.fine.label.toLocaleUpperCase()}
                .selected=${m.mine.mark === "fine"}
                @mc-press=${this.#mark(m.key, "fine")}
              ></mc-button>
              <mc-button
                kind="onInk"
                display
                data-stop=${m.mine.wait.stop}
                .label=${m.mine.wait.label.toLocaleUpperCase()}
                .selected=${m.mine.mark === "wait"}
                @mc-press=${this.#mark(m.key, "wait")}
              ></mc-button>
            </div>`
          : nothing
      }`;
  }
}
