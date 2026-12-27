import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import type { CardLanguage } from "../../../art/card-language.js";
import { TABLE_LAYOUTS } from "../../../table-layouts/index.js";
import {
  LAYOUT_OPTIONS_CHANGE,
  type LayoutOptionsElement,
  type TableLayoutEntry,
} from "../../../table-layouts/table-layout.js";
import { McLayoutOptionsStyles } from "./mc-layout-options.styles.js";

/** What has been brought in, so a screen opened again has it in its first draw. A failure is not kept. */
const makers = new WeakMap<TableLayoutEntry, () => LayoutOptionsElement>();

/**
 * # Layout options
 * Where the layout in use shows its own options, whichever layout it is (`TableLayoutEntry.loadOptions`). One without
 * options, one whose element is `hidden`, and one whose options cannot be fetched, show nothing; the fetch is tried
 * again when the screen is opened again.
 *
 * @element mc-layout-options
 * @prop layoutId - The layout in use.
 * @prop language - Passed to the layout's element.
 * @attr stop-prefix - Passed to the layout's element.
 * @prop layouts - The list of layouts (a test's own).
 * @fires mc-layout-options-change - The options came or went.
 */
export class McLayoutOptions extends LitElement {
  static override styles = McLayoutOptionsStyles;

  static override properties: PropertyDeclarations = {
    layoutId: { type: String, attribute: "layout-id" },
    language: { type: String },
    stopPrefix: { type: String, attribute: "stop-prefix" },
    layouts: { attribute: false },
    content: { state: true },
  };

  declare layoutId: string;
  declare language: CardLanguage;
  declare stopPrefix: string;
  declare layouts: readonly TableLayoutEntry[];
  declare content: LayoutOptionsElement | null;
  #shownId: string | null = null;

  constructor() {
    super();
    this.layoutId = "";
    this.language = "en";
    this.stopPrefix = "";
    this.layouts = TABLE_LAYOUTS;
    this.content = null;
    this.addEventListener(LAYOUT_OPTIONS_CHANGE, () => this.#takeRoom());
  }

  /** No room, and so no gap, while there is nothing to show: its element may hide itself. */
  #takeRoom(): void {
    this.toggleAttribute("hidden", this.content === null || Boolean(this.content.hidden));
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("layoutId") || changed.has("layouts")) this.#bring();
    if (this.content) {
      this.content.language = this.language;
      this.content.stopPrefix = this.stopPrefix;
    }
  }

  #bring(): void {
    const id = this.layoutId;
    if (id === this.#shownId) return;
    this.#shownId = id;
    this.content = null;
    const entry = this.layouts.find((one) => one.id === id);
    if (!entry?.loadOptions) return;
    const make = (maker: () => LayoutOptionsElement): void => {
      const element = maker();
      element.language = this.language;
      element.stopPrefix = this.stopPrefix;
      this.content = element;
    };
    const known = makers.get(entry);
    if (known) return make(known);
    entry.loadOptions().then(
      (maker) => {
        makers.set(entry, maker);
        if (this.#shownId === id) make(maker);
      },
      () => undefined,
    );
  }

  protected override updated(changed: PropertyValues): void {
    this.#takeRoom();
    if (changed.has("content"))
      this.dispatchEvent(new CustomEvent(LAYOUT_OPTIONS_CHANGE, { bubbles: true, composed: true }));
  }

  override render() {
    return this.content ? html`${this.content}` : nothing;
  }
}
