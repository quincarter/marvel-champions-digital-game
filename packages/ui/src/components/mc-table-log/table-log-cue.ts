import { layoutScale } from "../../shared/layout-scale.js";

/** How far past the list's edge a control may sit and still count as in view. */
const CUE_SLACK_PX = 1;

/** What the mark walks: the log's own shadow tree, and whether a controller has it now. */
export interface TableLogCueHost {
  readonly root: ParentNode;
  readonly on: boolean;
  readonly scroller: HTMLElement | null;
  /** The pressed filter's button: where the mark goes above the first row, or with no row control in view. */
  readonly pressed: HTMLElement | null;
}

const centre = (element: Element): number => {
  const box = element.getBoundingClientRect();
  return box.left + box.width / 2;
};

/**
 * The controller's mark (`data-cued`) over the filters and the rows' controls. By default it is on the newest
 * row's last control wholly in view; a step chooses one, kept while it stays in view (a filter always).
 */
export class TableLogCue {
  readonly #host: TableLogCueHost;
  #chosen: HTMLElement | null = null;
  /** The row control the mark left for the filters, to come back to. */
  #from: HTMLElement | null = null;

  constructor(host: TableLogCueHost) {
    this.#host = host;
  }

  get marked(): HTMLElement | null {
    return this.#host.root.querySelector<HTMLElement>("[data-cued]");
  }

  /** Left (-1) or right (1): along a row's controls, and along the filters. False when there is nothing that way. */
  sideways(step: 1 | -1): boolean {
    const cued = this.marked;
    if (!this.#host.on || !cued) return false;
    const filters = this.#filters();
    const at = filters.indexOf(cued);
    if (at >= 0) {
      const next = filters[at + step];
      if (next) return this.#take(next);
      // Right past the last filter goes back to the row the mark came from.
      return step > 0 && this.#from?.isConnected ? this.#take(this.#from) : false;
    }
    const row = this.#rows().find((controls) => controls.includes(cued));
    if (!row) return false;
    const next = row[row.indexOf(cued) + step];
    if (next) return this.#take(next);
    return step < 0 ? this.#toFilters(cued) : false;
  }

  /**
   * Up (-1) or down (1): to the nearest control of the next row that way. Between the filters and the first row in view
   * it goes to that row's last control, where the mark starts.
   */
  vertical(step: 1 | -1): boolean {
    const cued = this.marked;
    const scroller = this.#host.scroller;
    if (!this.#host.on || !cued || !scroller) return false;
    const rows = this.#rows();
    if (this.#filters().includes(cued)) {
      if (step < 0) return false;
      const view = scroller.getBoundingClientRect();
      const first = rows.find((controls) => this.#inView(controls[0]!, view)) ?? rows[0];
      return first ? this.#take(first.at(-1)!) : false;
    }
    const at = rows.findIndex((controls) => controls.includes(cued));
    if (at < 0) return false;
    const target = rows[at + step];
    if (!target) return step < 0 ? this.#toFilters(cued) : false;
    const here = centre(cued);
    return this.#take(
      target.reduce((best, next) => (Math.abs(centre(next) - here) < Math.abs(centre(best) - here) ? next : best)),
    );
  }

  /** Puts the mark where it belongs now: after a redraw, a scroll or a change of `on`. */
  mark(): void {
    for (const marked of this.#host.root.querySelectorAll("[data-cued]")) marked.removeAttribute("data-cued");
    const scroller = this.#host.scroller;
    if (!this.#host.on || !scroller) {
      this.#chosen = null;
      this.#from = null;
      return;
    }
    const view = scroller.getBoundingClientRect();
    const chosen = this.#chosen;
    if (chosen && (!chosen.isConnected || (!this.#filters().includes(chosen) && !this.#inView(chosen, view)))) {
      this.#chosen = null;
    }
    const target =
      this.#chosen ??
      this.#rows()
        .map((controls) => controls.filter((control) => this.#inView(control, view)).at(-1))
        .find((control) => control !== undefined) ??
      this.#host.pressed;
    target?.setAttribute("data-cued", "");
  }

  #toFilters(from: HTMLElement): boolean {
    const pressed = this.#host.pressed;
    if (!pressed) return false;
    this.#from = from;
    return this.#take(pressed);
  }

  #filters(): HTMLElement[] {
    return [...this.#host.root.querySelectorAll<HTMLElement>(".filter")];
  }

  /** The controls of each row that has any, in the order left and right walk them: undo last, after a sum's names. */
  #rows(): HTMLElement[][] {
    return [...this.#host.root.querySelectorAll<HTMLElement>(".row")]
      .map((row) => {
        const controls = [...row.querySelectorAll<HTMLElement>("[data-control]")];
        const last = (element: HTMLElement): number => (element.dataset.control === "undo" ? 1 : 0);
        return controls.sort((a, b) => last(a) - last(b));
      })
      .filter((controls) => controls.length > 0);
  }

  #inView(element: Element, view: DOMRect): boolean {
    // A pixel of slack: a control scrolled to the edge can land a fraction past it at a fractional zoom.
    const slack = CUE_SLACK_PX * layoutScale(this.#host.scroller!).y;
    const box = element.getBoundingClientRect();
    return box.top >= view.top - slack && box.bottom <= view.bottom + slack;
  }

  /** Chooses `control`, scrolls it into view (the whole row when it fits, so its sum shows too) and marks it. */
  #take(control: HTMLElement): true {
    this.#chosen = control;
    const scroller = this.#host.scroller;
    const row = control.closest<HTMLElement>(".row");
    if (scroller && row) {
      const view = scroller.getBoundingClientRect();
      const whole = row.getBoundingClientRect();
      const fits = whole.height <= view.height;
      const box = fits ? whole : control.getBoundingClientRect();
      // The first row of a round brings its heading with it.
      const heading = row.previousElementSibling;
      const top = fits && heading?.matches(".heading") ? heading.getBoundingClientRect().top : box.top;
      // Scrolled by the list's own offset rather than `scrollIntoView`, which could shift the layer over the canvas.
      const scale = layoutScale(scroller).y;
      if (top < view.top) scroller.scrollTop -= (view.top - top) / scale;
      else if (box.bottom > view.bottom) scroller.scrollTop += (box.bottom - view.bottom) / scale;
    }
    this.mark();
    return true;
  }
}
