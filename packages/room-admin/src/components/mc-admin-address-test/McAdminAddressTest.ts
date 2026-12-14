import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { AddressTestView } from "../../protocol/admin-protocol.js";
import { McAdminAddressTestStyles } from "./mc-admin-address-test.styles.js";

const GLYPHS = { ok: "✓", check: "!", failed: "✕", skipped: "–" } as const;

/**
 * # Admin address test
 * A button that tries the saved address from the server, and what that found, line by line: a mark with its word (never
 * colour alone), what it means, and what to do about it. A failure from inside the network proves little, so it says so.
 *
 * @element mc-admin-address-test
 * @fires mc-admin-test - The button was pressed. Carries nothing.
 */
export class McAdminAddressTest extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminAddressTestStyles];

  static override properties: PropertyDeclarations = { test: { attribute: false } };

  declare test: AddressTestView;

  #press = (): void => {
    if (this.test.canTest && !this.test.running) {
      this.dispatchEvent(new CustomEvent("mc-admin-test", { bubbles: true, composed: true }));
    }
  };

  override render() {
    const { running, canTest, button, reason, status, error, checks, tested, note } = this.test;
    return html`<div class="bar">
        <mc-button
          kind="secondary"
          hug
          tabbable
          aria-busy=${running ? "true" : "false"}
          .label=${button}
          .disabled=${!canTest || running}
          @mc-press=${this.#press}
        ></mc-button>
        <p class="quiet">${reason}</p>
      </div>
      <p class="status" role="status">${status}</p>
      <p class="error" role="alert">${error}</p>
      ${
        checks.length > 0
          ? html`<ul>
                ${checks.map(
                  ({ key, result, mark, title, detail }) =>
                    html`<li class=${result} data-key=${key}>
                      <span class="mark"><span aria-hidden="true">${GLYPHS[result]}</span>${mark}</span>
                      <div>
                        <p class="title">${title}</p>
                        ${detail ? html`<p class="detail">${detail}</p>` : nothing}
                      </div>
                    </li>`,
                )}
              </ul>
              ${note ? html`<p class="note">${note}</p>` : nothing}
              <p class="when quiet">${tested}</p>`
          : nothing
      }`;
  }
}
