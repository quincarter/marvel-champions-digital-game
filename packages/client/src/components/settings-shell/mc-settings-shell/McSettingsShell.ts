import { ThemeStyles, type HintGlyph } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { isBarOwnPress } from "../../../dom/top-bar-press.js";
import { McSettingsShellStyles } from "./mc-settings-shell.styles.js";
import { settingsShellBack } from "./mc-settings-shell.types.js";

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
 * @attr back-label - Back's word (the close's accessible name; in the `page` look, the close button's label).
 * @prop backGlyph - Back's key or pad glyph, or null.
 * @attr look - `ink` (the default: an ink panel, its close × before the title) or `page` (Settings): a wider frame over a
 *   darker scrim, the title first and a worded close button at the bar's end, tabs on the ink, and a paper page under them.
 *   With `compact` it fills the screen, with no frame.
 * @attr compact - A phone's bar and gutters.
 * @attr max - The panel's widest, px (640).
 * @attr fixed - The body does not scroll: the content fills it and scrolls itself. Under 560px tall the body scrolls after all.
 * @attr body-key - The body's `data-key` (the scene's scroll-position key).
 * @slot end - What sits at the bar's right end.
 * @slot tabs - What sits between the bar and the body.
 * @slot - The page's content.
 * @cssprop --shell-column - The content column's widest, px (760).
 * @cssprop --shell-gap - The gap between content children (16px).
 * @cssprop --shell-pad-top - The body's top padding (16px).
 * @fires mc-shell-back - The bar's own Back or close was pressed.
 */
export class McSettingsShell extends LitElement {
  static override styles = [ThemeStyles, McSettingsShellStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    backLabel: { type: String, attribute: "back-label" },
    backGlyph: { attribute: false },
    look: { type: String, reflect: true },
    compact: { type: Boolean, reflect: true },
    max: { type: Number },
    fixed: { type: Boolean, reflect: true },
    bodyKey: { type: String, attribute: "body-key" },
  };

  declare heading: string;
  declare backLabel: string;
  declare backGlyph: HintGlyph | null;
  declare look: "ink" | "page";
  declare compact: boolean;
  declare max: number;
  declare fixed: boolean;
  declare bodyKey: string;

  constructor() {
    super();
    this.heading = "";
    this.backLabel = "";
    this.backGlyph = null;
    this.look = "ink";
    this.compact = false;
    this.max = 640;
    this.fixed = false;
    this.bodyKey = "";
  }

  /** The scrolling body (the stick and the Page keys move it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** A press is the bar's own only when it did not come from something slotted into the bar's `end`. */
  #bar = (event: Event): void => {
    if (!isBarOwnPress(event)) return;
    this.#close(event);
  };

  #close = (event: Event): void => {
    event.stopPropagation();
    this.dispatchEvent(settingsShellBack());
  };

  override render() {
    const page = this.look === "page";
    return html`<mc-overlay-panel .max=${this.max} .label=${this.heading}
      ><mc-top-bar
        class="bar"
        variant="close"
        back-stop="back"
        .heading=${this.heading}
        .backLabel=${page ? "" : this.backLabel}
        .backGlyph=${page ? null : this.backGlyph}
        ?compact=${this.compact}
        @mc-press=${this.#bar}
        ><slot name="end" slot="end"></slot>${
          page
            ? html`<mc-hint-button
                slot="end"
                class="close"
                kind="onInk"
                plain
                hug
                data-stop="back"
                .label=${this.backLabel}
                .glyph=${this.backGlyph}
                @mc-press=${this.#close}
              ></mc-hint-button>`
            : nothing
        }</mc-top-bar
      ><slot name="tabs"></slot>
      <div class="body" data-key=${this.bodyKey || nothing}>
        <div class="content"><slot></slot></div></div
    ></mc-overlay-panel>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-shell": McSettingsShell;
  }
}
