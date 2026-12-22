import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { surroundingScale } from "../../shared/layout-scale.js";
import { bindActivation, type Activation } from "../../shared/press/activation.js";
import { onTap } from "../../shared/tap.js";
import type { ActivateDetail } from "../../shared/popup.types.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { McContextMenuStyles } from "./mc-context-menu.styles.js";
import type { ContextMenuModel } from "./mc-context-menu.types.js";

/** Keeps the menu this far from the viewport's edge. */
const EDGE = 4;

/** Whether the top-layer popover is showing (`:popover-open` is unknown to an older engine). */
function isPopoverOpen(layer: HTMLElement): boolean {
  try {
    return layer.matches(":popover-open");
  } catch {
    return false;
  }
}

/**
 * # Context menu
 * The game's own small right-click menu: a short list of entries at the press, drawn in the top layer (`popover`) so a
 * transformed or clipped ancestor cannot cut it (a fixed, high box where `showPopover` is missing). A scaled ancestor
 * (couch mode) does not reach the top layer, so the menu takes that scale itself and is as large as the page around it.
 * `model.x` / `y` are screen pixels (a press's `clientX` / `clientY`). Presentational: the
 * host owns the state and sets `model` to `null` after `mc-activate`. On open the first enabled entry has focus; the
 * arrows, Home and End move it; Escape, Tab, a press outside, a scroll, a resize or a blur dismiss it.
 *
 * @element mc-context-menu
 * @prop model - The press position, entries and accessible name (`ContextMenuModel`), or `null` (closed). With `sheet` it is a
 * bottom sheet over a dim scrim (x and y ignored) with a Cancel row.
 * @fires mc-activate - `detail.key`: the entry's key, or `outside` when dismissed.
 */
export class McContextMenu extends LitElement {
  static override styles = [ThemeStyles, McContextMenuStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: ContextMenuModel | null;
  #stopTap: (() => void) | null = null;
  /** Each entry's activation: a tap, a synthesized click (assistive technology), never the same press twice. */
  #items = new Map<HTMLElement, Activation>();
  #listening = false;
  #popover = false;

  constructor() {
    super();
    this.model = null;
  }

  get #menu(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".menu");
  }

  /** The top-layer box: transparent for the anchored popup, the dim scrim for a sheet. */
  get #layer(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".layer");
  }

  get #buttons(): HTMLButtonElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLButtonElement>(".item:not(:disabled)")];
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A reconnect re-arms what disconnect took down.
    if (this.hasUpdated) {
      this.#bindTap();
      this.#bindItems();
      if (this.model) this.#listen();
    }
  }

  override firstUpdated(): void {
    this.#bindTap();
  }

  #bindTap(): void {
    const layer = this.#layer;
    if (!layer || this.#stopTap) return;
    // The scrim (a sheet's dim area) is pressed like any control: press and release both on it, never a bare pointerup.
    // The entries have their own activation (`#bindItems`).
    this.#stopTap = onTap(layer, (event) => {
      if (!event.composedPath().includes(this.#menu as EventTarget)) this.#fire("outside");
    });
  }

  /** Binds each entry once: taps, and a click with no pointer behind it (a screen reader's), through the shared path. */
  #bindItems(): void {
    for (const [button, activation] of this.#items) {
      if (button.isConnected) continue;
      activation.dispose();
      this.#items.delete(button);
    }
    for (const button of this.renderRoot.querySelectorAll<HTMLButtonElement>(".item")) {
      if (this.#items.has(button)) continue;
      this.#items.set(
        button,
        bindActivation(button, {
          enabled: () => !button.disabled,
          // Enter / Space are handled here and cancelled, so the screen's focus route never hears them too.
          keyboard: true,
          onPress: () => this.#fire(button.dataset.key ?? "outside"),
        }),
      );
    }
  }

  override updated(changed: PropertyValues): void {
    this.#bindItems();
    const menu = this.#menu;
    const layer = this.#layer;
    if (!menu || !layer || !changed.has("model")) return;
    if (this.model) {
      layer.setAttribute("data-open", "");
      layer.toggleAttribute("data-sheet", !!this.model.sheet);
      this.#popover = typeof layer.showPopover === "function";
      if (this.#popover && !isPopoverOpen(layer)) {
        try {
          layer.showPopover();
        } catch {
          this.#popover = false;
        }
      }
      const scale = surroundingScale(this).x;
      this.#scaleLayer(layer, scale);
      if (!this.model.sheet) this.#place(layer, menu, this.model, scale);
      this.#listen();
      this.#buttons[0]?.focus({ preventScroll: true });
    } else {
      this.#unlisten();
      layer.removeAttribute("data-open");
      if (this.#popover && isPopoverOpen(layer)) {
        try {
          layer.hidePopover();
        } catch {
          // already closed
        }
      }
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unlisten();
    for (const activation of this.#items.values()) activation.dispose();
    this.#items.clear();
    this.#stopTap?.();
    this.#stopTap = null;
  }

  /**
   * In the top layer the surrounding scale is applied to the layer, over a window that much smaller, so the menu and the
   * sheet are drawn as large as the page. The fallback box sits inside the scaled ancestor and needs nothing.
   */
  #scaleLayer(layer: HTMLElement, scale: number): void {
    const own = this.#popover && scale !== 1;
    layer.style.transform = own ? `scale(${scale})` : "";
    layer.style.transformOrigin = own ? "0 0" : "";
    layer.style.width = own ? `${window.innerWidth / scale}px` : "";
    layer.style.height = own ? `${window.innerHeight / scale}px` : "";
    if (own) layer.style.setProperty("--menu-scale", String(scale));
    else layer.style.removeProperty("--menu-scale");
  }

  /** At the press, then pulled back inside the viewport once its size is known. */
  #place(layer: HTMLElement, menu: HTMLElement, model: ContextMenuModel, scale: number): void {
    const box = menu.getBoundingClientRect();
    const left = Math.max(EDGE, Math.min(model.x, window.innerWidth - box.width - EDGE));
    const top = Math.max(EDGE, Math.min(model.y, window.innerHeight - box.height - EDGE));
    // Screen pixels to the layer's own: the top layer starts at the window's corner, the fallback box at its ancestor's
    // (a scaled one, or one an engine makes the containing block because it is a size container).
    const origin = this.#popover ? null : layer.getBoundingClientRect();
    menu.style.setProperty("--menu-x", `${(left - (origin?.left ?? 0)) / scale}px`);
    menu.style.setProperty("--menu-y", `${(top - (origin?.top ?? 0)) / scale}px`);
  }

  readonly #onOutside = (event: Event): void => {
    // A sheet's scrim is pressed like any control (a tap), not dismissed on the finger going down.
    if (this.model?.sheet) return;
    if (event.composedPath().includes(this.#menu as EventTarget)) return;
    this.#fire("outside");
  };

  readonly #onScroll = (event: Event): void => {
    if (event.composedPath().includes(this.#menu as EventTarget)) return;
    this.#fire("outside");
  };

  readonly #onDismiss = (): void => this.#fire("outside");

  #listen(): void {
    if (this.#listening) return;
    this.#listening = true;
    window.addEventListener("pointerdown", this.#onOutside, true);
    window.addEventListener("scroll", this.#onScroll, true);
    window.addEventListener("resize", this.#onDismiss);
    window.addEventListener("blur", this.#onDismiss);
  }

  #unlisten(): void {
    if (!this.#listening) return;
    this.#listening = false;
    window.removeEventListener("pointerdown", this.#onOutside, true);
    window.removeEventListener("scroll", this.#onScroll, true);
    window.removeEventListener("resize", this.#onDismiss);
    window.removeEventListener("blur", this.#onDismiss);
  }

  #fire(key: string): void {
    this.dispatchEvent(
      new CustomEvent<ActivateDetail>("mc-activate", { detail: { key }, bubbles: true, composed: true }),
    );
  }

  #onKey(event: KeyboardEvent): void {
    const buttons = this.#buttons;
    const at = buttons.indexOf((this.renderRoot as ShadowRoot).activeElement as HTMLButtonElement);
    const move = (to: number): void => {
      event.preventDefault();
      buttons[(to + buttons.length) % buttons.length]?.focus({ preventScroll: true });
    };
    switch (event.key) {
      case "ArrowDown":
        return move(at + 1);
      case "ArrowUp":
        return move(at < 0 ? -1 : at - 1);
      case "Home":
        return move(0);
      case "End":
        return move(buttons.length - 1);
      case "Escape":
      case "Tab":
        event.preventDefault();
        return this.#fire("outside");
    }
  }

  override render() {
    const m = this.model;
    return html`<div class="layer" popover="manual" data-tap-unclipped>
      <div
        class="menu"
        role="menu"
        aria-label=${m?.label ?? nothing}
        @keydown=${(event: KeyboardEvent) => this.#onKey(event)}
        @contextmenu=${(event: Event) => event.preventDefault()}
      >
        ${
          m
            ? repeat(
                m.items,
                (item) => item.key,
                (item) => this.#item(item.key, item.label, item.disabled),
              )
            : nothing
        }
        ${m?.sheet ? this.#item("outside", m.cancel ?? "", false, "cancel") : nothing}
      </div>
    </div>`;
  }

  #item(key: string, label: string, disabled?: boolean, extra = "") {
    return html`<button class="item ${extra}" type="button" role="menuitem" data-key=${key} ?disabled=${disabled}>
      ${label}
    </button>`;
  }
}
