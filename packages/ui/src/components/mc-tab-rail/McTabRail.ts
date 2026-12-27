import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { layoutScale } from "../../shared/layout-scale.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-button/mc-button.js";
import type { TabRailTab } from "../../shared/tab-rail.types.js";
import { McTabRailStyles } from "./mc-tab-rail.styles.js";

/**
 * # Tab rail
 * A recessed strip of equal cells (`mc-button` kind `rail`), the chosen one an ink fill, with an optional count badge
 * on a tab that has news. Pressed only by a tap, like every button. The chosen tab is named by the rail's `selected`
 * id or by a tab's own `selected`; either marks the cell (`aria-selected`, `selected`).
 *
 * @element mc-tab-rail
 * @prop tabs - The cells, in order (`TabRailTab`).
 * @attr selected - The chosen tab's id.
 * @attr prefix - Put before a tab's id in its cell's `data-key` and in the key `mc-activate` reports ("tab:").
 * @attr look - `rail` (the recessed strip, the default) or `page`: tabs on an ink bar over a paper page, each as wide as its
 *   word needs, the chosen one the page's own paper (`mc-button` kind `tab`). When they don't all fit, every word is set
 *   smaller by the same amount (down to 8px), so no tab is cut or smaller than its neighbours.
 * @attr size - The cells' label size in px (0 keeps the button's own).
 * @fires mc-activate - A tap on an available cell: `detail.key` is `prefix + id`, `detail.id` the tab's id.
 */
export class McTabRail extends LitElement {
  static override styles = [ThemeStyles, McTabRailStyles];

  static override properties: PropertyDeclarations = {
    tabs: { attribute: false },
    selected: { type: String, reflect: true },
    prefix: { type: String },
    size: { type: Number },
    label: { type: String },
    look: { type: String, reflect: true },
  };

  declare tabs: readonly TabRailTab[];
  declare selected: string;
  declare prefix: string;
  declare size: number;
  /** The rail's accessible name ("Filter by type"), already translated. */
  declare label: string;
  declare look: "rail" | "page";
  #resize: ResizeObserver | null = null;
  #frame = 0;

  constructor() {
    super();
    this.tabs = [];
    this.selected = "";
    this.prefix = "tab:";
    this.size = 0;
    this.label = "";
    this.look = "rail";
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "tablist");
    if (typeof ResizeObserver === "undefined") return;
    // A frame later, never inside the observer's delivery (as `McButton`).
    this.#resize = new ResizeObserver(() => {
      cancelAnimationFrame(this.#frame);
      this.#frame = requestAnimationFrame(() => this.#fit());
    });
    this.#resize.observe(this);
    // Measured against the fallback font until the web fonts are in.
    void document.fonts?.ready.then(() => this.#fit());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.#frame);
    this.#resize?.disconnect();
    this.#resize = null;
  }

  /** The page look: the largest size, up to the page's own `--mc-button-size`, at which every word fits the rail. */
  #fit(): void {
    if (this.look !== "page" || !this.isConnected || this.clientWidth === 0) return;
    this.style.removeProperty("--mc-button-size");
    let size = parseFloat(getComputedStyle(this).getPropertyValue("--mc-button-size")) || 0;
    while (this.scrollWidth > this.clientWidth && size > 8) {
      size = Math.max(8, size - 0.5);
      this.style.setProperty("--mc-button-size", `${size}px`);
    }
  }

  protected override updated(): void {
    // The cells draw their words after the rail does.
    const cells = [...this.renderRoot.querySelectorAll("mc-button")];
    void Promise.all(cells.map((cell) => cell.updateComplete)).then(() => this.#fit());
    if (this.label) this.setAttribute("aria-label", this.label);
    else this.removeAttribute("aria-label");
  }

  /**
   * Brings the chosen tab's cell into view along `scroller` (the rail's own sideways-swiping container, which the host
   * owns): a bare scroll of `scroller`, never of the page. It waits for the rail's own render, so the cell it finds is
   * the one the current `selected` / tab flags drew, not the one before; nothing moves when the cell already shows or the
   * scroller does not overflow. Returns whether the scroller moved.
   */
  async revealSelected(scroller: HTMLElement): Promise<boolean> {
    await this.updateComplete;
    const chosen = this.tabs.find((tab) => tab.selected === true || (this.selected !== "" && tab.id === this.selected));
    if (!chosen || scroller.scrollWidth <= scroller.clientWidth) return false;
    const cell = [...this.renderRoot.querySelectorAll<HTMLElement>("mc-button")].find(
      (button) => button.dataset.key === this.prefix + chosen.id,
    );
    if (!cell) return false;
    const from = scroller.getBoundingClientRect();
    const at = cell.getBoundingClientRect();
    const before = scroller.scrollLeft;
    const scale = layoutScale(scroller).x;
    if (at.left < from.left) scroller.scrollLeft += (at.left - from.left) / scale;
    else if (at.right > from.right) scroller.scrollLeft += (at.right - from.right) / scale;
    return scroller.scrollLeft !== before;
  }

  /** Resolves the id against the tabs as they are now: a tab removed or disabled since the last render takes no press. */
  #press(id: string): void {
    const tab = this.tabs.find((candidate) => candidate.id === id);
    if (!tab || this.#unavailable(tab)) return;
    this.dispatchEvent(
      new CustomEvent("mc-activate", {
        detail: { key: this.prefix + tab.id, id: tab.id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #unavailable(tab: TabRailTab): boolean {
    return tab.disabled !== undefined && tab.disabled !== false;
  }

  override render() {
    return html`${repeat(
      this.tabs,
      (tab) => tab.id,
      (tab) => {
        const chosen = tab.selected === true || (this.selected !== "" && tab.id === this.selected);
        return html`<div class="cell">
          <mc-button
            data-key=${this.prefix + tab.id}
            data-stop=${this.prefix + tab.id}
            kind=${this.look === "page" ? "tab" : "rail"}
            ?plain=${this.look === "page"}
            role="tab"
            aria-selected=${chosen ? "true" : "false"}
            style=${this.size ? `--mc-button-size:${this.size}px` : ""}
            .label=${tab.label}
            ?selected=${chosen}
            ?disabled=${this.#unavailable(tab)}
            .reason=${typeof tab.disabled === "string" ? tab.disabled : ""}
            @mc-press=${() => this.#press(tab.id)}
          ></mc-button>
          ${
            tab.badge && tab.badge > 0 && !chosen
              ? html`<span class="badge">${tab.badge > 9 ? "9+" : tab.badge}</span>`
              : nothing
          }
        </div>`;
      },
    )}`;
  }
}
