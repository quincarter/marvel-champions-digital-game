/**
 * A polite status line only a screen reader hears, for something the Phaser table draws as text a screen reader cannot
 * read (the play area's "2 ready" count on its scroll chevrons, issue #1519). The line is a visually hidden
 * `role="status"` element on the document body, put there empty on the first line said and removed by `dispose`: a
 * screen reader often skips the text of a live region that arrives already filled, so the element is in the page a
 * settle delay before anything is written to it.
 *
 * A line that changes quickly (a row scrolled past several cards) is said once it settles: `say` waits `delayMs` for
 * the next line before writing, and writes nothing when the line has not changed.
 */
export class LiveStatus {
  readonly #name: string;
  readonly #delayMs: number;
  #element: HTMLElement | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #written = "";

  /** `name` marks the element (`data-live-status`), so a test can find it. */
  constructor(name: string, delayMs = 500) {
    this.#name = name;
    this.#delayMs = delayMs;
  }

  /** Says `text` once it stops changing; "" clears the line. */
  say(text: string): void {
    if (this.#element === null && typeof document !== "undefined") this.#make();
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      this.#write(text);
    }, this.#delayMs);
  }

  /** Drops any line waiting to be said and takes the element off the page. */
  dispose(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#element?.remove();
    this.#element = null;
    this.#written = "";
  }

  #write(text: string): void {
    if (text === this.#written) return;
    this.#written = text;
    if (this.#element) this.#element.textContent = text;
  }

  #make(): HTMLElement {
    const element = document.createElement("div");
    element.setAttribute("role", "status");
    element.setAttribute("aria-live", "polite");
    element.setAttribute("aria-atomic", "true");
    element.dataset.liveStatus = this.#name;
    // Visually hidden, still read: the usual clip, so it takes no room and no pointer.
    Object.assign(element.style, {
      position: "absolute",
      width: "1px",
      height: "1px",
      margin: "-1px",
      padding: "0",
      overflow: "hidden",
      clipPath: "inset(50%)",
      whiteSpace: "nowrap",
      border: "0",
      pointerEvents: "none",
    });
    document.body.append(element);
    this.#element = element;
    return element;
  }
}
