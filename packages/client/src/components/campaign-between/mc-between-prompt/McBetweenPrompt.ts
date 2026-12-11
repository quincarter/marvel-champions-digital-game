import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BetweenElement } from "../shared/BetweenElement.js";
import { BetweenTextStyles } from "../shared/between.styles.js";
import type { BetweenPromptModel } from "../campaign-between.types.js";
import { McBetweenPromptStyles } from "./mc-between-prompt.styles.js";

/**
 * # Between scenarios prompt
 * One seat's question: the hero it is asked of, the printed text and its rulebook page, then the answers. On my own open question the
 * answers are pressable, "Keep none" answers an optional one with nothing, and Confirm sends the picks. On another seat's question
 * (or one I have answered) the same answers are read-only and the ones picked are framed: everyone sees every seat's pick.
 *
 * @element mc-between-prompt
 * @prop model - `BetweenPromptModel`.
 * @attr mine - Set from the model: this is my open question.
 * @fires mc-campaign-between - `{ type: "pick" | "confirm" | "decline" }`.
 */
export class McBetweenPrompt extends BetweenElement {
  static override styles = [BetweenTextStyles, McBetweenPromptStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    mine: { type: Boolean, reflect: true },
  };

  declare model: BetweenPromptModel | null;
  declare mine: boolean;

  constructor() {
    super();
    this.model = null;
    this.mine = false;
  }

  protected override willUpdate(): void {
    this.mine = (this.model?.mine ?? false) && !(this.model?.answered ?? false);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h3 class="display hero">${m.heroName}</h3>
      <p class="label line">${m.line}</p>
      <p class="body text">${m.text}</p>
      ${m.citation ? html`<p class="note cite">${m.citation}</p>` : nothing}
      <div class="options">
        ${repeat(
          m.options,
          (option) => option.id,
          (option) => html`<mc-between-option .model=${option}></mc-between-option>`,
        )}
      </div>
      ${
        m.decline
          ? html`<mc-button
              class="decline"
              kind="onInk"
              data-stop=${m.decline.stop}
              .label=${m.decline.label}
              .selected=${m.decline.chosen}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "decline", key: m.key });
              }}
            ></mc-button>`
          : nothing
      }
      ${
        m.confirm
          ? html`<mc-hint-button
              class="confirm"
              kind="primary"
              display
              data-stop=${m.confirm.stop}
              .label=${m.confirm.label.toLocaleUpperCase()}
              ?disabled=${!m.confirm.enabled}
              .reason=${m.confirm.reason ?? ""}
              .glyph=${m.confirm.enabled ? m.confirm.glyph : null}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                if (m.confirm?.enabled) this.emit({ type: "confirm", key: m.key });
              }}
            ></mc-hint-button>`
          : nothing
      }`;
  }
}
