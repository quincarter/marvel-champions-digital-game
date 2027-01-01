/**
 * How long a pointer's press lasts for the focus it gives. A mouse's focus comes with its mousedown, in the same task as
 * the pointerdown. A finger's comes later, with the compatibility mousedown the phone sends after the lift, and on a
 * step drawn on the lift (`tapped`) that focus lands on whatever the new step put under the finger. So a finger's press
 * lasts past its lift, until the tap's own click has been handled, or `TAP_FOCUS_MS` after the lift when no click comes.
 * A real finger stays down far longer than one task, which is why a `setTimeout(0)` after the pointerdown was not enough
 * (#1831: after a held tap on Use, the download step's Back had the focus, and the next Enter or A went back).
 */

/** How long after a finger lifts its compatibility mousedown (and the focus it gives) can still come. */
export const TAP_FOCUS_MS = 400;

export class PressSpan {
  readonly #ended: () => void;
  #on = false;
  #touch = false;
  #id = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;

  /** `ended` runs once each press is over, after the focus it could give. */
  constructor(ended: () => void = () => {}) {
    this.#ended = ended;
  }

  /** A press is going on, or a finger's has lifted and its focus may still come. */
  get on(): boolean {
    return this.#on;
  }

  down(pointerType: string): void {
    const id = ++this.#id;
    this.#on = true;
    this.#touch = pointerType === "touch";
    clearTimeout(this.#timer);
    if (!this.#touch) this.#timer = setTimeout(() => this.#end(id), 0);
  }

  /** The finger lifted (or the touch was cancelled): its focus and its click come next, or not at all. */
  lifted(): void {
    if (this.#on && this.#touch) this.#endIn(TAP_FOCUS_MS);
  }

  /** The tap's own click: the focus it brings came just before it. */
  clicked(): void {
    if (this.#on && this.#touch) this.#endIn(0);
  }

  /** Listens on `root` for a press and on its window for the lift and the click. Returns the unbind. */
  bind(root: HTMLElement): () => void {
    const view = root.ownerDocument.defaultView ?? window;
    const down = (event: Event): void => this.down((event as PointerEvent).pointerType ?? "");
    const lifted = (): void => this.lifted();
    const clicked = (): void => this.clicked();
    root.addEventListener("pointerdown", down, { capture: true });
    view.addEventListener("pointerup", lifted, { capture: true });
    view.addEventListener("pointercancel", lifted, { capture: true });
    view.addEventListener("click", clicked, { capture: true });
    return () => {
      root.removeEventListener("pointerdown", down, { capture: true });
      view.removeEventListener("pointerup", lifted, { capture: true });
      view.removeEventListener("pointercancel", lifted, { capture: true });
      view.removeEventListener("click", clicked, { capture: true });
      clearTimeout(this.#timer);
      this.#on = false;
    };
  }

  #endIn(ms: number): void {
    const id = this.#id;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#end(id), ms);
  }

  #end(id: number): void {
    if (id !== this.#id || !this.#on) return;
    this.#on = false;
    this.#ended();
  }
}
