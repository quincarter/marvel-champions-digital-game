import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { t as isBarOwnPress } from "./top-bar-press-B60EvcEj.js";
// src/components/settings-shell/mc-settings-shell/mc-settings-shell.styles.ts
/** The menu pages' shared frame: the bar's 60px and paper rule, and one body that scrolls (or hands scrolling to its content). */
var McSettingsShellStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    color: var(--mc-text-paper);
    --shell-gutter: 24px;
  }
  :host([compact]) {
    --shell-gutter: 16px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .bar {
    flex: none;
    --mc-top-bar-height: 60px;
    border-bottom: 2px solid color-mix(in srgb, var(--mc-fill-paper) 40%, transparent);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--shell-pad-top, 16px) var(--shell-gutter) var(--shell-gutter);
  }
  :host([fixed]) .body {
    overflow: visible;
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: var(--shell-gap, 16px);
    width: 100%;
    max-width: var(--shell-column, 760px);
    margin: 0 auto;
  }
  :host([fixed]) .content {
    height: 100%;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
// src/components/settings-shell/mc-settings-shell/mc-settings-shell.types.ts
/** The one event the shell raises: its bar's own Back (or close) was pressed. Pages translate it into their feature's event. */
var SETTINGS_SHELL_BACK = "mc-shell-back";
var settingsShellBack = () => new CustomEvent(SETTINGS_SHELL_BACK, {
	bubbles: true,
	composed: true
});
// src/components/settings-shell/mc-settings-shell/McSettingsShell.ts
/**
* # Settings shell
* The one frame of the menu pages (Settings, Controls, Save data, Unlocks): an `mc-overlay-panel` holding the ink `mc-top-bar`
* (a drawn close with Back's glyph, the translated title, `end` for header extras), a `tabs` slot under it (a tab rail, a
* search field), and one body that scrolls natively (or, with `fixed`, leaves scrolling to the list inside it) holding the
* page's content in a centered column. A page composes it, fills the slots and keeps only its own sections.
*
* Back is the shell's own event, `mc-shell-back`: it is raised only for a press on the bar's own Back or close control, and a
* control slotted into `end` (a search toggle, a door) can never be taken for it however it presses. `scroller` is the body.
*
* @element mc-settings-shell
* @attr heading - The title, already translated.
* @attr back-label - Back's word (the close's accessible name).
* @prop backGlyph - Back's key or pad glyph, or null.
* @attr compact - A phone's bar and gutters.
* @attr max - The panel's widest, px (640).
* @attr fixed - The body does not scroll: the content fills it and scrolls itself.
* @attr body-key - The body's `data-key` (the scene's scroll-position key).
* @slot end - What sits at the bar's right end.
* @slot tabs - What sits between the bar and the body.
* @slot - The page's content.
* @cssprop --shell-column - The content column's widest, px (760).
* @cssprop --shell-gap - The gap between content children (16px).
* @cssprop --shell-pad-top - The body's top padding (16px).
* @fires mc-shell-back - The bar's own Back or close was pressed.
*/
var McSettingsShell = class extends i$1 {
	static styles = [ThemeStyles, McSettingsShellStyles];
	static properties = {
		heading: { type: String },
		backLabel: {
			type: String,
			attribute: "back-label"
		},
		backGlyph: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		},
		max: { type: Number },
		fixed: {
			type: Boolean,
			reflect: true
		},
		bodyKey: {
			type: String,
			attribute: "body-key"
		}
	};
	constructor() {
		super();
		this.heading = "";
		this.backLabel = "";
		this.backGlyph = null;
		this.compact = false;
		this.max = 640;
		this.fixed = false;
		this.bodyKey = "";
	}
	/** The scrolling body (the stick and the Page keys move it). */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	/** A press is the bar's own only when it did not come from something slotted into the bar's `end`. */
	#bar = (event) => {
		if (!isBarOwnPress(event)) return;
		event.stopPropagation();
		this.dispatchEvent(settingsShellBack());
	};
	render() {
		return b`<mc-overlay-panel .max=${this.max} .label=${this.heading}
      ><mc-top-bar
        class="bar"
        variant="close"
        back-stop="back"
        .heading=${this.heading}
        .backLabel=${this.backLabel}
        .backGlyph=${this.backGlyph}
        ?compact=${this.compact}
        @mc-press=${this.#bar}
        ><slot name="end" slot="end"></slot></mc-top-bar
      ><slot name="tabs"></slot>
      <div class="body" data-key=${this.bodyKey || A}>
        <div class="content"><slot></slot></div></div
    ></mc-overlay-panel>`;
	}
};
// src/components/settings-shell/mc-settings-shell/mc-settings-shell.ts
if (!customElements.get("mc-settings-shell")) customElements.define("mc-settings-shell", McSettingsShell);
