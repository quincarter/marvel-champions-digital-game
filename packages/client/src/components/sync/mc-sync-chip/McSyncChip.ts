import { McPress, PressBaseStyles, type PressSemantics } from "@mc/ui";
import { html, nothing, svg, type PropertyDeclarations, type PropertyValues } from "lit";
import { SYNC_NOW_STOP, type SyncChipInput } from "./mc-sync-chip.types.js";
import { McSyncChipStyles } from "./mc-sync-chip.styles.js";

/** A press always turns the icon at least once, however quick the sync: the player sees the press was taken. */
export const SYNC_SPIN_MIN_MS = 900;

/** Two arrows chasing each other round a circle: the refresh mark. */
const REFRESH = svg`<path d="M20 12a8 8 0 0 1-13.66 5.66" /><path d="M4 12a8 8 0 0 1 13.66-5.66" />
  <path d="M18 2.5v4h-4" /><path d="M6 21.5v-4h4" />`;

/**
 * # Sync chip
 * Device sync's state where a player looks for their progress (the Title, Your stats): the status line and a Sync now
 * button with a refresh mark, so a game finished on another device can be fetched without opening Settings ▸ Save data.
 * The owner shows it only while sync is on. The whole chip is one press control on the shared activation path (`McPress`):
 * the focus stop `sync-now`, and a tap, the route's `click()` or Enter / Space raise `mc-pressed` with its `action`.
 *
 * The mark turns while a sync runs, and at least once after a press. While a sync runs, and for a while after one (the
 * cooldown, `view/sync-chip-model.ts`), the chip is drawn unavailable and a press does nothing.
 *
 * @element mc-sync-chip
 * @prop input - What it says (`SyncChipInput`).
 * @prop action - What a press reports (default `"sync-now"`; a screen may give its own typed detail).
 * @attr attention - The status needs a look (reflected from the input).
 * @attr spinning - The mark is turning (reflected).
 * @fires mc-pressed - `PressDetail`, its `action` the chip's.
 */
export class McSyncChip extends McPress {
  static override styles = [PressBaseStyles, McSyncChipStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    input: { attribute: false },
    attention: { type: Boolean, reflect: true },
    spinning: { type: Boolean, reflect: true },
  };

  declare input: SyncChipInput | null;
  declare attention: boolean;
  declare spinning: boolean;
  #spinUntil = 0;
  #spinTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super();
    this.input = null;
    this.action = SYNC_NOW_STOP;
    this.stop = SYNC_NOW_STOP;
    this.attention = false;
    this.spinning = false;
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    const input = this.input;
    this.attention = input?.attention ?? false;
    this.disabled = !input || input.busy || input.cooldown === true;
    this.spinning = (input?.busy ?? false) || Date.now() < this.#spinUntil;
  }

  protected override semantics(): PressSemantics {
    return { role: "button" };
  }

  /** A press (only ever an available one) starts the mark turning at once, before the sync reports it is running. */
  override press(): void {
    if (this.disabled) return;
    this.#spinUntil = Date.now() + SYNC_SPIN_MIN_MS;
    if (this.#spinTimer !== null) clearTimeout(this.#spinTimer);
    this.#spinTimer = setTimeout(() => {
      this.#spinTimer = null;
      this.requestUpdate();
    }, SYNC_SPIN_MIN_MS);
    this.requestUpdate();
    super.press();
  }

  override disconnectedCallback(): void {
    if (this.#spinTimer !== null) clearTimeout(this.#spinTimer);
    this.#spinTimer = null;
    super.disconnectedCallback();
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<span class="status">${input.status}</span>
      <span class="button">
        <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">${REFRESH}</svg>
        <span class="label">${input.label}</span>
      </span>`;
  }
}
