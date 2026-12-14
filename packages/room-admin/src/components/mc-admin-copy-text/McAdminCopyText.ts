import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { text as words } from "../../store/admin.store.js";
import { McAdminCopyTextStyles } from "./mc-admin-copy-text.styles.js";

/**
 * # Admin copy text
 * Text to copy, as one block with a button under it: an invitation, a Caddyfile, a Compose service. Where the browser
 * gives the page no clipboard, one press on the block still selects all of it.
 *
 * @element mc-admin-copy-text
 * @attr text - What to copy, as it is.
 * @attr label - What it is, above it. The button then names it, for a screen reader.
 * @attr help - A quiet line under it.
 */
export class McAdminCopyText extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminCopyTextStyles];

  static override properties: PropertyDeclarations = {
    text: { type: String },
    label: { type: String },
    help: { type: String },
    copied: { state: true },
  };

  declare text: string;
  declare label: string;
  declare help: string;
  /** The text last copied: different text has not been. */
  declare copied: string;

  constructor() {
    super();
    this.text = "";
    this.label = "";
    this.help = "";
    this.copied = "";
  }

  #copy = async (): Promise<void> => {
    const { text } = this;
    try {
      await navigator.clipboard.writeText(text);
      this.copied = text;
    } catch {
      // Refused by the browser: one press on the text still selects it all.
    }
  };

  override render() {
    const t = words.invite;
    return html`${this.label ? html`<p class="label">${this.label}</p>` : nothing}
      <pre>${this.text}</pre>
      ${this.help ? html`<p class="help">${this.help}</p>` : nothing}
      ${
        // A browser gives a page the clipboard over HTTPS or on the server's own machine only.
        navigator.clipboard
          ? html`<div class="copy">
              <mc-button
                hug
                tabbable
                .label=${t.copy}
                .accessibleLabel=${this.label ? t.copyNamed(this.label) : ""}
                @mc-press=${this.#copy}
              ></mc-button>
              <p role="status">${this.copied === this.text ? t.copied : ""}</p>
            </div>`
          : nothing
      }`;
  }
}
