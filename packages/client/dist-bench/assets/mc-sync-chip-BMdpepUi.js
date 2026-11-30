import { J as b, K as A, X as i, Y as w, _ as McPress, g as PressBaseStyles } from "./dom-ring-DIjOu6gq.js";
// src/components/sync/mc-sync-chip/mc-sync-chip.types.ts
/** The focus stop of the chip's button: the same key on every screen that shows it. */
var SYNC_NOW_STOP = "sync-now";
// src/components/sync/mc-sync-chip/mc-sync-chip.styles.ts
/**
* The status in quiet small capitals, then the button: a rim in the text's own colour (ink on paper, paper on the phone's
* ink ground) holding the refresh mark and "Sync now", 44px tall. The button wraps under the words when it must.
*/
var McSyncChipStyles = i`
  :host {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 4px 10px;
    min-width: 0;
    color: var(--sync-chip-text, var(--title-text, var(--mc-text-ink)));
  }
  .status {
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    overflow-wrap: anywhere;
    opacity: 0.7;
  }
  :host([attention]) .status {
    opacity: 1;
    color: var(--sync-chip-attention, currentColor);
  }
  .button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 44px;
    padding: 0 12px 0 10px;
    border: 2px solid currentColor;
    font-weight: 700;
    font-size: 11px;
    line-height: 1;
    white-space: nowrap;
    transition: background-color 120ms ease;
  }
  :host(:not([disabled]):hover) .button {
    background: color-mix(in srgb, currentColor 12%, transparent);
  }
  /* Unavailable (a sync running, or the cooldown after one): dimmed, kept in place. */
  :host([disabled]) .button {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
  :host([disabled]) {
    cursor: default;
  }
  .mark {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The mark turns while a sync runs (and once after a press), at full strength even while the button is dimmed. */
  :host([spinning]) .button {
    opacity: 1;
  }
  :host([spinning]) .mark {
    animation: mc-sync-spin 900ms linear infinite;
  }
  @keyframes mc-sync-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host([spinning]) .mark {
      animation-duration: 2700ms;
    }
  }
`;
/** Two arrows chasing each other round a circle: the refresh mark. */
var REFRESH = w`<path d="M20 12a8 8 0 0 1-13.66 5.66" /><path d="M4 12a8 8 0 0 1 13.66-5.66" />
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
var McSyncChip = class extends McPress {
	static styles = [PressBaseStyles, McSyncChipStyles];
	static properties = {
		...McPress.properties,
		input: { attribute: false },
		attention: {
			type: Boolean,
			reflect: true
		},
		spinning: {
			type: Boolean,
			reflect: true
		}
	};
	#spinUntil = 0;
	#spinTimer = null;
	constructor() {
		super();
		this.input = null;
		this.action = SYNC_NOW_STOP;
		this.stop = SYNC_NOW_STOP;
		this.attention = false;
		this.spinning = false;
	}
	willUpdate(changed) {
		super.willUpdate(changed);
		const input = this.input;
		this.attention = input?.attention ?? false;
		this.disabled = !input || input.busy || input.cooldown === true;
		this.spinning = (input?.busy ?? false) || Date.now() < this.#spinUntil;
	}
	semantics() {
		return { role: "button" };
	}
	/** A press (only ever an available one) starts the mark turning at once, before the sync reports it is running. */
	press() {
		if (this.disabled) return;
		this.#spinUntil = Date.now() + 900;
		if (this.#spinTimer !== null) clearTimeout(this.#spinTimer);
		this.#spinTimer = setTimeout(() => {
			this.#spinTimer = null;
			this.requestUpdate();
		}, 900);
		this.requestUpdate();
		super.press();
	}
	disconnectedCallback() {
		if (this.#spinTimer !== null) clearTimeout(this.#spinTimer);
		this.#spinTimer = null;
		super.disconnectedCallback();
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<span class="status">${input.status}</span>
      <span class="button">
        <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">${REFRESH}</svg>
        <span class="label">${input.label}</span>
      </span>`;
	}
};
// src/components/sync/mc-sync-chip/mc-sync-chip.ts
if (!customElements.get("mc-sync-chip")) customElements.define("mc-sync-chip", McSyncChip);
export { SYNC_NOW_STOP as t };
