import type { ReactiveController, ReactiveControllerHost } from "lit";

export interface ModalOptions {
  /** Whether the modal is open now (read after every update of the host). */
  readonly open: () => boolean;
  /** The dialog element: it gets `role="dialog"`, `aria-modal` and its name, and focus goes into it. */
  readonly dialog: () => HTMLElement | null;
  /** Its accessible name, already translated. */
  readonly label: () => string;
  /** The parts behind it: they are made `inert` while it is open (no focus, no press, hidden from assistive technology). */
  readonly background: () => readonly (HTMLElement | null)[];
  /** Escape (or the pad's B, which the scene routes here too) asks to close it: the owner changes its state. */
  readonly dismiss: () => void;
  /** Where focus returns on close; default the element that held it when the modal opened. */
  readonly returnFocus?: () => HTMLElement | null;
  /** What takes focus inside when it opens; default its first button. */
  readonly focusIn?: (dialog: HTMLElement) => HTMLElement | null;
}

/**
 * # Modal controller
 * The one lifecycle of a chooser drawn over a screen, as a controller a host element composes (no base class): while it is open the
 * dialog is `role="dialog"` with `aria-modal` and a name, everything behind it is `inert`, focus goes in and returns to where it was
 * (or `returnFocus`), and Escape asks to dismiss. A close restores the background at once, and a host that is removed while open
 * leaves nothing inert. The host calls `modal.dismiss()` from its own B / press-away paths so all of them take one route.
 */
export class ModalController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: ModalOptions;
  #open = false;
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
    this.#host.addEventListener("keydown", this.#onKey);
  }

  hostDisconnected(): void {
    this.#host.removeEventListener("keydown", this.#onKey);
    this.#restoreBackground();
    this.#open = false;
  }

  hostUpdated(): void {
    this.sync();
  }

  /**
   * Applies the modal's state now: called after every host update, and by a host whose background renders later than it does
   * (a child element's own first render). Idempotent: an open modal makes any background part not yet inert inert.
   */
  sync(): void {
    const open = this.#options.open();
    const dialog = this.#options.dialog();
    if (open && dialog) {
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-label", this.#options.label());
    }
    if (open && !this.#open) {
      this.#open = true;
      this.#opener = this.#activeElement();
      this.#restoreBackground();
      for (const part of this.#options.background()) {
        if (!part) continue;
        part.setAttribute("inert", "");
        this.#inerted.push(part);
      }
      if (dialog) (this.#options.focusIn?.(dialog) ?? dialog.querySelector<HTMLElement>("mc-button, button"))?.focus();
    } else if (open && this.#open) {
      for (const part of this.#options.background()) {
        if (!part || this.#inerted.includes(part)) continue;
        part.setAttribute("inert", "");
        this.#inerted.push(part);
      }
    } else if (!open && this.#open) {
      this.#open = false;
      this.#restoreBackground();
      (this.#options.returnFocus?.() ?? this.#opener)?.focus();
      this.#opener = null;
    }
  }

  /** Asks to close it, as Escape does. */
  dismiss(): void {
    if (this.#open) this.#options.dismiss();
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

  readonly #onKey = (event: KeyboardEvent): void => {
    if (!this.#open || event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    this.#options.dismiss();
  };
}
