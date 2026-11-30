import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { balancedTwoLines } from "../../../view/campaign-cover-title.js";
import { McCoverTitleStyles } from "./mc-cover-title.styles.js";

/**
 * # Cover title
 * The box name as two balanced lines in Bangers (a small tag may be slotted above them, as the tag slot), capitalised here so a spec reads the capitals the player does. Both lines take
 * one size: `size` (the most the room's height allows), shrunk until the wider line fits the width it has (a refit when the width
 * changes or the display face arrives).
 *
 * @element mc-cover-title
 * @attr name - The box's name.
 * @attr size - The largest size in px.
 * @slot tag - A small tag above the lines.
 */
export class McCoverTitle extends LitElement {
  static override styles = [ThemeStyles, McCoverTitleStyles];

  static override properties: PropertyDeclarations = {
    name: { type: String },
    size: { type: Number },
  };

  declare name: string;
  declare size: number;
  #resize: ResizeObserver | null = null;

  constructor() {
    super();
    this.name = "";
    this.size = 96;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(() => this.#fit());
      this.#resize.observe(this);
    }
    void document.fonts?.ready.then(() => {
      if (this.isConnected) this.#fit();
    });
  }

  override disconnectedCallback(): void {
    this.#resize?.disconnect();
    this.#resize = null;
    super.disconnectedCallback();
  }

  protected override updated(): void {
    this.#fit();
  }

  /** Both lines at the largest size, then a step smaller until neither runs past the width. */
  #fit(): void {
    const lines = [...this.renderRoot.querySelectorAll<HTMLElement>(".line")];
    if (lines.length === 0 || this.clientWidth === 0) return;
    let size = this.size;
    this.style.setProperty("--size", `${size}px`);
    while (size > 12 && lines.some((line) => line.scrollWidth > this.clientWidth)) {
      size -= 1;
      this.style.setProperty("--size", `${size}px`);
    }
  }

  override render() {
    const [first, second] = balancedTwoLines(this.name);
    if (!first) return nothing;
    return html`<slot name="tag"></slot>
      <h1 aria-label=${this.name}>
        <span class="line">${first.toLocaleUpperCase()}</span
        >${second ? html`<span class="line">${second.toLocaleUpperCase()}</span>` : nothing}
      </h1>`;
  }
}
