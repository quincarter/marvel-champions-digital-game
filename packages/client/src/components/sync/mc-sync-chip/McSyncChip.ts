import { PRESS_EVENT, type PressDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { SYNC_NOW_STOP, type SyncChipInput } from "./mc-sync-chip.types.js";
import { McSyncChipStyles } from "./mc-sync-chip.styles.js";

/**
 * # Sync chip
 * Device sync's state where a player looks for their progress (the Title, Your stats): the status line and a Sync now
 * button, so a game finished on another device can be fetched without opening Settings ▸ Save data. The owner shows it
 * only while sync is on. The button is the focus stop `sync-now`; its press (a tap, or the focus route's `click()`)
 * raises `mc-pressed` with the `action` the owner gave the chip, which the owner's feature relay turns into its event.
 *
 * @element mc-sync-chip
 * @prop input - What it says (`SyncChipInput`).
 * @prop action - What a press reports (the owner's own action: a key, or a typed detail).
 * @attr attention - The status needs a look (reflected from the input).
 * @fires mc-pressed - `PressDetail`, its `action` the chip's.
 */
export class McSyncChip extends LitElement {
  static override styles = McSyncChipStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    action: { attribute: false },
    attention: { type: Boolean, reflect: true },
  };

  declare input: SyncChipInput | null;
  declare action: unknown;
  declare attention: boolean;

  constructor() {
    super();
    this.input = null;
    this.action = SYNC_NOW_STOP;
    this.attention = false;
  }

  protected override willUpdate(): void {
    this.attention = this.input?.attention ?? false;
  }

  /** The inner button's `mc-press`, said as the chip's own press: the owner hears one event, never the button's too. */
  readonly #pressed = (event: Event): void => {
    event.stopPropagation();
    if (this.input?.busy) return;
    this.dispatchEvent(
      new CustomEvent<PressDetail>(PRESS_EVENT, {
        detail: { action: this.action, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
  };

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<span class="status">${input.status}</span>
      <mc-button
        kind="quiet"
        hug
        plain
        data-stop=${SYNC_NOW_STOP}
        .label=${input.label}
        ?disabled=${input.busy}
        @mc-press=${this.#pressed}
      ></mc-button>`;
  }
}
