import { PRESS_EVENT, tapped, type PressDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { TitleFooterInput } from "./mc-title-footer.types.js";
import { McTitleFooterStyles } from "./mc-title-footer.styles.js";
import "../../sync/mc-sync-chip/mc-sync-chip.js";

/**
 * # Title footer
 * The footer line: the card-pool note, the release notes link (and Discord where the top row has no room for its icon)
 * and the build version, after a badge on a build that isn't the release (the beta site).
 * Each link is a focus stop by its key; a tap, and the focus route pressing it, raise
 * `mc-pressed` with that key as the action. A link's activation is the shared `tapped()` binding of its own render, so a
 * link that goes away (the conditional ones), a changed set of links and a re-attached footer leave nothing bound.
 *
 * @element mc-title-footer
 * @prop input - What it says (`TitleFooterInput`).
 * @fires mc-pressed - `PressDetail`, its `action` the link key.
 */
export class McTitleFooter extends LitElement {
  static override styles = McTitleFooterStyles;

  static override properties: PropertyDeclarations = { input: { attribute: false } };

  declare input: TitleFooterInput | null;

  constructor() {
    super();
    this.input = null;
  }

  #press(key: string): void {
    this.dispatchEvent(
      new CustomEvent<PressDetail>(PRESS_EVENT, {
        detail: { action: key, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`${input.aside ? html`<div class="aside">${input.aside}</div>` : nothing}
      ${input.sync ? html`<div class="sync"><mc-sync-chip .input=${input.sync}></mc-sync-chip></div>` : nothing}
      <div class="line">
        <span class="note">${input.note}</span>
        <div class="right">
          ${repeat(
            input.links,
            (link) => link.key,
            (link) =>
              html`<div
                class="link"
                role="link"
                tabindex="-1"
                data-stop=${link.key}
                ${tapped(() => this.#press(link.key), undefined, { click: true })}
              >
                <span>${link.label}</span>
              </div>`,
          )}
          ${input.badge ? html`<span class="badge">${input.badge}</span>` : nothing}
          <span class="version">${input.version}</span>
        </div>
      </div>`;
  }
}
