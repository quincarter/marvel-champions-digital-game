import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { AdminChatLineRef } from "../../api/admin-api.types.js";
import type { ChatLineView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminChatStyles } from "./mc-admin-chat.styles.js";
import type { AdminRemoveLineDetail } from "./mc-admin-chat.types.js";

/**
 * # Admin chat
 * What was said in a room, oldest first, each line with a button that takes it out for everyone.
 *
 * @element mc-admin-chat
 * @fires mc-admin-remove-line - `AdminRemoveLineDetail`.
 */
export class McAdminChat extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminChatStyles];
  static override properties: PropertyDeclarations = { lines: { attribute: false } };

  declare lines: readonly ChatLineView[];
  #focused = false;

  constructor() {
    super();
    this.lines = [];
  }

  protected override willUpdate(changed: PropertyValues): void {
    this.#focused = changed.has("lines") && Boolean(this.shadowRoot?.activeElement);
  }

  /** The button pressed goes with its line: the reader stays in the chat. */
  protected override updated(): void {
    if (this.#focused && !this.shadowRoot?.activeElement) {
      this.renderRoot.querySelector("ul")?.focus({ preventScroll: true });
    }
  }

  #remove(line: AdminChatLineRef): void {
    const detail: AdminRemoveLineDetail = { line };
    this.dispatchEvent(new CustomEvent("mc-admin-remove-line", { detail, bubbles: true, composed: true }));
  }

  #line({ name, text: words, time, remove, line }: ChatLineView) {
    return html`<li>
      <div class="said">
        <div class="who"><b>${name}</b>, ${time}</div>
        <div class=${line ? nothing : "removed"}>${words}</div>
      </div>
      ${
        line
          ? html`<mc-icon-button
              icon="trash"
              tabindex="0"
              .name=${remove}
              .action=${"remove"}
              @mc-pressed=${() => this.#remove(line)}
            ></mc-icon-button>`
          : nothing
      }
    </li>`;
  }

  override render() {
    if (this.lines.length === 0) return html`<mc-empty-state .message=${text.chat.empty}></mc-empty-state>`;
    return html`<ul tabindex="-1" aria-label=${text.chat.title}>
      ${repeat(
        this.lines,
        ({ key }) => key,
        (line) => this.#line(line),
      )}
    </ul>`;
  }
}
