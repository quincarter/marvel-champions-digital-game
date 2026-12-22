import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { layoutScale } from "../../shared/layout-scale.js";
import { AnchoredPlateController, samePlacement } from "../../shared/anchored-plate.controller.js";
import { tapped } from "../../shared/tapped.js";
import { McTipPlateStyles } from "./mc-tip-plate.styles.js";
import { TIP_ARROW, tipPlacement, tipWidthFor, type TipPlacement } from "./tip-placement.js";

/**
 * # Tip plate
 * An aspect's tip on an ink plate: its name, tagline and one-line tip, a caution rule and a link to its lesson, with an
 * arrow toward the control it explains. It covers the screen with a transparent backdrop so it sits over everything and a
 * tap anywhere else shuts it: that tap lands on the backdrop, never on the control beneath. Placement follows
 * `tipPlacement` (below the anchor, above where there is no room, clamped inside the screen), measured in the host's own
 * box, so a transformed ancestor does not move it.
 *
 * Mount it only while the tip is open: it measures on connect and again on a resize or a scroll.
 *
 * @element mc-tip-plate
 * @prop anchor - The element the tip points at (a chip's "i"); null puts the plate at the middle of the screen.
 * @attr heading - The aspect's name, already translated.
 * @attr tagline - The line under the name.
 * @attr body - The short tip.
 * @attr link-label - The lesson link's words ("Aspects ▸").
 * @attr link-reason - Why the link is not live ("Coming soon"), shown beside it; empty with a live link.
 * @attr link-available - The link is live (a press raises `mc-tip-link`).
 * @attr link-stop - The link's focus stop key (`data-stop`).
 * @fires mc-tip-link - A tap, or Enter on its stop, on the live link.
 * @fires mc-tip-hover - The mouse entered or left the region around the control and the plate: `detail.over`.
 * @fires mc-tip-close - A tap on the backdrop (anywhere that is not the plate).
 */
export class McTipPlate extends LitElement {
  static override styles = [ThemeStyles, McTipPlateStyles];

  static override properties: PropertyDeclarations = {
    anchor: { attribute: false },
    heading: { type: String },
    tagline: { type: String },
    body: { type: String },
    linkLabel: { type: String, attribute: "link-label" },
    linkReason: { type: String, attribute: "link-reason" },
    linkAvailable: { type: Boolean, attribute: "link-available" },
    linkStop: { type: String, attribute: "link-stop" },
  };

  declare anchor: Element | null;
  declare heading: string;
  declare tagline: string;
  declare body: string;
  declare linkLabel: string;
  declare linkReason: string;
  declare linkAvailable: boolean;
  declare linkStop: string;
  /** Where the plate was last placed (null before the first measure). Not reactive: the plate is written straight to its style. */
  placement: TipPlacement | null = null;

  constructor() {
    super();
    this.addEventListener("pointermove", this.#hover);
    this.addEventListener("pointerleave", this.#leftWindow);
    this.anchor = null;
    this.heading = "";
    this.tagline = "";
    this.body = "";
    this.linkLabel = "";
    this.linkReason = "";
    this.linkAvailable = false;
    this.linkStop = "";
  }

  /** The shared anchored-plate lifecycle (it measures on update, resize, scroll and any size change of host, anchor or plate). Coordinates here are this host's own box. */
  protected readonly anchored = new AnchoredPlateController(this, {
    plate: () => this.renderRoot.querySelector(".plate"),
    anchor: () => this.anchor,
    measure: () => this.#place(),
  });

  /** Measures the screen (this host fills it), the anchor and the plate, and settles the plate where `tipPlacement` says. */
  #place(): void {
    const plate = this.renderRoot.querySelector<HTMLElement>(".plate");
    if (!plate) return;
    const drawn = this.getBoundingClientRect();
    // Both boxes are in screen pixels; the plate is styled in this host's layout pixels.
    const scale = layoutScale(this);
    const screen = { width: drawn.width / scale.x, height: drawn.height / scale.y };
    // No anchor, or one that has left the page, puts the plate at the middle of the screen.
    const target = this.anchored.anchorRect();
    const anchor = target
      ? {
          x: (target.x - drawn.x) / scale.x,
          y: (target.y - drawn.y) / scale.y,
          width: target.width / scale.x,
          height: target.height / scale.y,
        }
      : { x: screen.width / 2, y: screen.height / 2, width: 0, height: 0 };
    const width = tipWidthFor(screen.width);
    plate.style.width = `${width}px`;
    const height = plate.offsetHeight;
    const next = tipPlacement(anchor, height, { x: 0, y: 0, width: screen.width, height: screen.height }, width);
    if (samePlacement(this.placement, next)) return;
    this.placement = next;
    // Straight to the plate's style, not through reactive state: a measure after render must not cost a second render.
    plate.style.left = `${next.panel.x}px`;
    plate.style.top = `${next.panel.y}px`;
    plate.style.width = `${next.panel.width}px`;
    plate.style.visibility = "";
    plate.dataset.above = next.above ? "true" : "false";
    const arrow = this.renderRoot.querySelector<HTMLElement>(".arrow");
    if (arrow) {
      arrow.style.display = next.arrow ? "" : "none";
      arrow.style.left = `${next.arrowX - next.panel.x - TIP_ARROW}px`;
    }
  }

  /**
   * The control, the gap and the plate are one hover region: the screen keeps the tip open while a mouse is anywhere in
   * it, so the mouse can cross to the lesson link, and lets it close once the mouse has left it. The plate covers the
   * control from the moment it opens, so the region is read from where the mouse is (`pointermove` on the host), never
   * from the control's own enter and leave. A tip opened with the mouse resting elsewhere (a key, a pad) is not closed by
   * the mouse moving about until it has been inside the region once.
   */
  #hover = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") return;
    const over = this.#inRegion(event.clientX, event.clientY);
    if (over) this.#armed = true;
    if (over === this.#over || (!over && !this.#armed)) return;
    this.#over = over;
    this.dispatchEvent(new CustomEvent("mc-tip-hover", { detail: { over }, bubbles: true, composed: true }));
  };

  /** The mouse left the window: it is outside the region. */
  #leftWindow = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse" || !this.#armed || this.#over === false) return;
    this.#over = false;
    this.dispatchEvent(new CustomEvent("mc-tip-hover", { detail: { over: false }, bubbles: true, composed: true }));
  };

  /** Whether a point is inside the box around the control and the plate (the gap between them included). */
  #inRegion(x: number, y: number): boolean {
    const plate = this.renderRoot.querySelector<HTMLElement>(".plate")?.getBoundingClientRect();
    const anchor = this.anchor?.getBoundingClientRect();
    if (!plate) return false;
    const left = Math.min(plate.left, anchor?.left ?? plate.left);
    const top = Math.min(plate.top, anchor?.top ?? plate.top);
    const right = Math.max(plate.right, anchor?.right ?? plate.right);
    const bottom = Math.max(plate.bottom, anchor?.bottom ?? plate.bottom);
    return x >= left && x <= right && y >= top && y <= bottom;
  }

  /** Whether the mouse has been seen in the region (or was resting on the control when the plate opened). */
  #armed = false;
  /** What the screen was last told (`null`: nothing yet). */
  #over: boolean | null = null;

  protected override updated(): void {
    // The plate opens under a mouse resting on the control: it is `:hover` until the plate covers it and the mouse moves.
    if (!this.#armed && this.anchor?.matches(":hover")) this.#armed = true;
  }

  #close = (): void => {
    this.dispatchEvent(new CustomEvent("mc-tip-close", { bubbles: true, composed: true }));
  };

  #link = (): void => {
    if (this.linkAvailable) this.dispatchEvent(new CustomEvent("mc-tip-link", { bubbles: true, composed: true }));
  };

  override render() {
    return html`<div class="backdrop" aria-hidden="true" ${tapped(this.#close)}></div>
      <div class="plate" data-above="false" style="left: 0px; top: 0px; visibility: hidden">
        <span class="arrow" style="display: none"></span>
        <h3 class="heading">${this.heading}</h3>
        <p class="tagline">${this.tagline}</p>
        <p class="body">${this.body}</p>
        ${
          this.linkAvailable
            ? html`<button
                type="button"
                class="link"
                tabindex="-1"
                data-stop=${this.linkStop || nothing}
                ${tapped(this.#link, undefined, { click: true })}
              >
                ${this.linkLabel}
              </button>`
            : html`<span class="link off">${this.linkLabel}${this.linkReason ? ` · ${this.linkReason}` : ""}</span>`
        }
      </div>`;
  }
}
