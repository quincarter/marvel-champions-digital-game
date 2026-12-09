import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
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
 * transformed or clipped ancestor cannot cut it (a fixed, high box where `showPopover` is missing). Presentational: the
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
      if (this.model) this.#listen();
    }
  }

  override firstUpdated(): void {
    this.#bindTap();
  }

  #bindTap(): void {
    const layer = this.#layer;
    if (!layer || this.#stopTap) return;
    // The tap rule: press and release both on the entry (or the scrim), never a bare pointerup.
    this.#stopTap = onTap(layer, (event) => {
      const path = event.composedPath();
      const button = path.find(
        (node): node is HTMLButtonElement => node instanceof HTMLButtonElement && node.dataset.key !== undefined,
      );
      if (button) {
        if (!button.disabled) this.#fire(button.dataset.key!);
      } else if (!path.includes(this.#menu as EventTarget)) this.#fire("outside");
    });
  }

  override updated(changed: PropertyValues): void {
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
      if (!this.model.sheet) this.#place(menu, this.model);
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
    this.#stopTap?.();
    this.#stopTap = null;
  }

  /** At the press, then pulled back inside the viewport once its size is known. */
  #place(menu: HTMLElement, model: ContextMenuModel): void {
    const box = menu.getBoundingClientRect();
    const left = Math.max(EDGE, Math.min(model.x, window.innerWidth - box.width - EDGE));
    const top = Math.max(EDGE, Math.min(model.y, window.innerHeight - box.height - EDGE));
    menu.style.setProperty("--menu-x", `${left}px`);
    menu.style.setProperty("--menu-y", `${top}px`);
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
      case "Enter":
      case " ": {
        const key = (event.target as HTMLElement | null)?.dataset?.key;
        if (key === undefined) return;
        event.preventDefault();
        return this.#fire(key);
      }
    }
  }

  override render() {
    const m = this.model;
    return html`<div class="layer" popover="manual">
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
