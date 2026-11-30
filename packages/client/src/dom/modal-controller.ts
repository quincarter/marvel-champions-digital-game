import type { ReactiveController, ReactiveControllerHost } from "lit";

export interface ModalOptions {
  /** Whether the modal is open now (read after every update of the host). */
  readonly open: () => boolean;
  /** The dialog element: it gets `role="dialog"`, `aria-modal` and its name, and focus goes into it. Null while it is not drawn yet. */
  readonly dialog: () => HTMLElement | null;
  /** Its accessible name, already translated. */
  readonly label: () => string;
  /** The parts behind it: they are made `inert` while it is open (no focus, no press, hidden from assistive technology). */
  readonly background: () => readonly (HTMLElement | null)[];
  /** Escape (or the pad's B, which the scene routes here too) asks to close it: the owner changes its state. */
  readonly dismiss: () => void;
  /** Where focus returns on close; default the element that held it when the modal opened. */
  readonly returnFocus?: () => HTMLElement | null;
  /** What takes focus inside when it opens; default its first button. A null answer means "not drawn yet": it is tried again. */
  readonly focusIn?: (dialog: HTMLElement) => HTMLElement | null;
}

/**
 * # Modal controller
 * The one lifecycle of a chooser drawn over a screen, as a controller a host element composes (no base class): while it is open the
 * dialog is `role="dialog"` with `aria-modal` and a name, everything behind it is `inert`, focus goes in and returns to where it was
 * (or `returnFocus`), and Escape asks to dismiss.
 *
 * It owns the connected state and the identity of the dialog it set up, because a dialog's content is often drawn after the host
 * updates (a nested Lit child, a slot that fills later):
 *
 * - **Readiness:** focus entry is pending until a target exists. `focusIn` (default: the first button) answering null, or no
 *   dialog yet, leaves it pending; the next `sync()` (every host update, a `slotchange` on the dialog, or the dialog's own
 *   `updateComplete`) tries again, and it stops once focus has gone in.
 * - **Replacement:** a different dialog element while open gets its semantics and its own focus entry.
 * - **Background:** only parts this controller made inert are restored (an `inert` the page set itself is left alone), and parts
 *   that appear later while open are made inert too.
 * - **Disconnect:** a host removed while open restores the background and, if the opener is still in the page, its focus; a
 *   `sync()` that is still pending afterwards (a child's `updateComplete`) does nothing.
 */
export class ModalController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: ModalOptions;
  #connected = false;
  #open = false;
  #dialog: HTMLElement | null = null;
  #focused = false;
  /** Watches a dialog whose content is not drawn yet, so the focus entry runs when it appears. */
  #watch: MutationObserver | null = null;
  #inerted: HTMLElement[] = [];
  #opener: HTMLElement | null = null;

  constructor(host: ReactiveControllerHost & HTMLElement, options: ModalOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  get isOpen(): boolean {
    return this.#open;
  }

  hostConnected(): void {
    this.#connected = true;
    this.#host.addEventListener("keydown", this.#onKey);
  }

  hostDisconnected(): void {
    this.#connected = false;
    this.#host.removeEventListener("keydown", this.#onKey);
    this.#dialog?.removeEventListener("slotchange", this.#onSlotChange, true);
    this.#restoreBackground();
    if (this.#open) {
      const opener = this.#opener;
      if (opener?.isConnected) opener.focus();
    }
    this.#open = false;
    this.#dialog = null;
    this.#focused = false;
    this.#stopWatching();
    this.#opener = null;
  }

  hostUpdated(): void {
    this.sync();
  }

  /**
   * Applies the modal's state now: after every host update, on a `slotchange` of the dialog, and when the dialog's own render
   * completes. Idempotent, and a no-op for a host that is not connected.
   */
  sync(): void {
    if (!this.#connected) return;
    const open = this.#options.open();
    const dialog = open ? this.#options.dialog() : null;
    if (open && !this.#open) {
      this.#open = true;
      this.#opener = this.#activeElement();
    }
    if (open) {
      if (dialog !== this.#dialog) {
        this.#dialog?.removeEventListener("slotchange", this.#onSlotChange, true);
        this.#dialog = dialog;
        this.#focused = false;
        this.#stopWatching();
        dialog?.addEventListener("slotchange", this.#onSlotChange, true);
      }
      if (dialog) {
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
        dialog.setAttribute("aria-label", this.#options.label());
      }
      this.#inertBackground();
      if (dialog && !this.#focused) this.#enter(dialog);
    } else if (this.#open) {
      this.#open = false;
      this.#dialog?.removeEventListener("slotchange", this.#onSlotChange, true);
      this.#dialog = null;
      this.#focused = false;
      this.#stopWatching();
      this.#restoreBackground();
      (this.#options.returnFocus?.() ?? this.#opener)?.focus();
      this.#opener = null;
    }
  }

  /** Asks to close it, as Escape does. */
  dismiss(): void {
    if (this.#open) this.#options.dismiss();
  }

  /** Moves focus into the dialog; while there is no target yet, watches the dialog's tree and tries again when it changes. */
  #enter(dialog: HTMLElement): void {
    const target = this.#options.focusIn?.(dialog) ?? this.#firstControl(dialog);
    if (target) {
      target.focus();
      this.#focused = true;
      this.#stopWatching();
      return;
    }
    if (this.#watch) return;
    // The dialog is a Lit child (or a slot) that draws its controls after this host did: its own tree changing is the signal.
    this.#watch = new MutationObserver(() => this.sync());
    this.#watch.observe(dialog.shadowRoot ?? dialog, { childList: true, subtree: true });
  }

  /** The dialog's first button: in its own tree (a Lit child draws them in its shadow root) or the light DOM it was given. */
  #firstControl(dialog: HTMLElement): HTMLElement | null {
    const selector = "mc-button, button";
    return dialog.shadowRoot?.querySelector<HTMLElement>(selector) ?? dialog.querySelector<HTMLElement>(selector);
  }

  #stopWatching(): void {
    this.#watch?.disconnect();
    this.#watch = null;
  }

  #inertBackground(): void {
    for (const part of this.#options.background()) {
      if (!part || this.#inerted.includes(part) || part.hasAttribute("inert")) continue;
      part.setAttribute("inert", "");
      this.#inerted.push(part);
    }
  }

  #restoreBackground(): void {
    for (const part of this.#inerted) part.removeAttribute("inert");
    this.#inerted = [];
  }

  #activeElement(): HTMLElement | null {
    let active: Element | null = document.activeElement;
    // Through nested shadow roots, to the control that really holds focus.
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active instanceof HTMLElement ? active : null;
  }

  readonly #onSlotChange = (): void => this.sync();

  readonly #onKey = (event: KeyboardEvent): void => {
    if (!this.#open || event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    this.#options.dismiss();
  };
}
