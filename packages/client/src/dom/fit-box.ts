/**
 * The box Phaser's FIT draws the canvas in (couch mode, a fixed resolution), for what Phaser does not scale: `index.html`
 * lays #mc-outlet (the routed Lit page) out at the game's size and draws it over the canvas's box, so a page, the panels
 * over it and the table are always the same size in the same place, bars included.
 *
 * Under FIT an element can keep its layout size while it is drawn bigger or smaller, which no ResizeObserver reports: what
 * bakes a picture for its drawn size listens for `FIT_SCALE_EVENT` on the window too.
 */
interface Size {
  readonly width: number;
  readonly height: number;
}

/** On the window, once the page is drawn at a new scale. */
export const FIT_SCALE_EVENT = "mc-fit-scale";

let current = 1;

/** Screen pixels per page pixel; 1 outside FIT. */
export function fitScale(): number {
  return current;
}

/**
 * Marks the document for a game of `size` drawn FIT in `parent`, or clears it (null: no transform on the page then).
 * Worked out as Phaser does (centred, whole pixels) rather than read from it, as its loop may be asleep under a page.
 */
export function markFitBox(parent: HTMLElement | null, size: Size | null): void {
  const root = globalThis.document?.documentElement;
  if (root === undefined) return;
  let scale = 1;
  if (size === null || parent === null || parent.clientWidth <= 0 || parent.clientHeight <= 0) {
    root.removeAttribute("data-fit");
    for (const name of ["x", "y", "width", "height", "scale"]) root.style.removeProperty(`--mc-fit-${name}`);
  } else {
    scale = Math.min(parent.clientWidth / size.width, parent.clientHeight / size.height);
    const margin = (room: number, drawn: number): number => Math.max(0, Math.floor((room - drawn * scale) / 2));
    root.style.setProperty("--mc-fit-x", `${margin(parent.clientWidth, size.width)}px`);
    root.style.setProperty("--mc-fit-y", `${margin(parent.clientHeight, size.height)}px`);
    root.style.setProperty("--mc-fit-width", `${size.width}px`);
    root.style.setProperty("--mc-fit-height", `${size.height}px`);
    root.style.setProperty("--mc-fit-scale", String(scale));
    root.setAttribute("data-fit", "");
  }
  if (scale === current) return;
  current = scale;
  window.dispatchEvent(new Event(FIT_SCALE_EVENT));
}
