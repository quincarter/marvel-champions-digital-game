import { ThemeStyles, type McDialog } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { McReplayMenuStyles } from "./mc-replay-menu.styles.js";
import type { ReplayMenuItem, ReplayMenuModel } from "./mc-replay-menu.types.js";

/**
 * # Replay menu
 * What a replay's bar has no room for on an upright phone (#659): a dialog with a grid of buttons, in groups, over Close.
 * The buttons scroll when they outgrow the screen. Each is a focus stop by its key; Close is `close`.
 *
 * @element mc-replay-menu
 * @prop model - `ReplayMenuModel`.
 * @fires mc-activate - `{ key }`: a button was pressed.
 * @fires mc-dialog-dismiss - A tap on the scrim (from `mc-dialog`).
 */
export class McReplayMenu extends LitElement {
  static override styles = [ThemeStyles, McReplayMenuStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: ReplayMenuModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The buttons' scroller, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  #press(key: string): void {
    this.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
  }

  readonly #button = (item: ReplayMenuItem) =>
    html`<mc-button
      data-stop=${item.key}
      kind="secondary"
      wrap
      .label=${item.label}
      ?disabled=${!item.enabled}
      @mc-press=${() => this.#press(item.key)}
    ></mc-button>`;

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-dialog .heading=${model.heading} .width=${420}>
      ${model.groups
        .filter((group) => group.length > 0)
        .map((group) => html`<div class="group">${repeat(group, (item) => item.key, this.#button)}</div>`)}
      <mc-button
        slot="footer"
        data-stop="close"
        kind="primary"
        .label=${model.closeLabel}
        @mc-press=${() => this.#press("close")}
      ></mc-button>
    </mc-dialog>`;
  }
}
