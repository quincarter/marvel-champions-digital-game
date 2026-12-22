import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles, onThemeTabChange, themeTab } from "@mc/ui";
import { McMediaFrameStyles } from "./mc-media-frame.styles.js";

/**
 * The element the dark mode tab's box is measured from (`themeTab`): the panel layer, or the routed page's outlet, which
 * covers the same box.
 */
function screenOf(from: Node): HTMLElement | null {
  for (let node: Node | null = from; node; node = node.parentNode ?? (node as ShadowRoot).host ?? null) {
    if (node instanceof HTMLElement && (node.hasAttribute("data-mc-layer") || node.id === "mc-outlet")) return node;
  }
  return null;
}

/**
 * # Media setup frame
 * The ground every first-launch step stands on: the ink title bar, then the panel (full width on a phone, a boxed panel
 * on a tablet or desktop). The body scrolls where it does not fit; the foot never does.
 *
 * @element mc-media-frame
 * @attr wide - A wider panel (the What to download step).
 * @slot - The step's body.
 * @slot foot - The step's buttons.
 *
 * The dark mode tab floats at the top centre of every page; on a narrow screen the title would run under it, so the bar
 * drops its words below the tab (`--mc-media-drop`) while they overlap it, the way `mc-top-bar` does.
 * @cssprop --mc-media-panel - The boxed panel's width (620px, 760px when `wide`).
 */
export class McMediaFrame extends LitElement {
  static override styles = [BaseStyles, McMediaFrameStyles];

  static override properties: PropertyDeclarations = {
    wide: { type: Boolean, reflect: true },
  };

  declare wide: boolean;

  constructor() {
    super();
    this.wide = false;
  }

  #offTab: (() => void) | null = null;
  #resize: ResizeObserver | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#offTab = onThemeTabChange(this.#clearTab);
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(this.#clearTab);
      this.#resize.observe(this);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#offTab?.();
    this.#offTab = null;
    this.#resize?.disconnect();
    this.#resize = null;
  }

  protected override updated(): void {
    this.style.setProperty("--mc-media-panel", this.wide ? "760px" : "620px");
    this.#clearTab();
  }

  /** Drops the title below the dark mode tab while the two would overlap sideways. */
  readonly #clearTab = (): void => {
    const title = this.renderRoot.querySelector<HTMLElement>(".title");
    if (!title) return;
    const tab = themeTab();
    // The tab is in the screen's own px from its top-left; the rects are the window's, and scaled in couch mode.
    const screen = screenOf(this);
    const base = screen?.getBoundingClientRect();
    const scale = (screen && base && base.width / (screen.offsetWidth || 1)) || 1;
    const left = base?.left ?? 0;
    const box = title.getBoundingClientRect();
    const overlaps =
      tab !== null && (box.right - left) / scale > tab.left - 6 && (box.left - left) / scale < tab.right + 6;
    const top = (this.getBoundingClientRect().top - (base?.top ?? 0)) / scale;
    const drop = overlaps ? Math.max(0, Math.ceil(tab.bottom - top)) : 0;
    const value = `${drop}px`;
    if (this.style.getPropertyValue("--mc-media-drop") !== value) this.style.setProperty("--mc-media-drop", value);
  };

  override render() {
    return html`<div class="bar"><span class="title">MARVEL CHAMPIONS</span></div>
      <div class="panel">
        <div class="body"><slot></slot></div>
        <div class="foot"><slot name="foot"></slot></div>
      </div>`;
  }
}
