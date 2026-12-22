import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { layoutScale } from "../../../shared/layout-scale.js";
import { AnchoredPlateController, samePlacement } from "../../../shared/anchored-plate.controller.js";
import { tapped } from "../../../shared/tapped.js";
import { TIP_ARROW, tipPlacement, tipWidthFor } from "../../mc-tip-plate/tip-placement.js";
import { McTermTipStyles } from "./mc-term-tip.styles.js";
import { TERM_LINK_EVENT, type McTermTipProps, type TermTipPlace } from "./mc-term-tip.types.js";

/**
 * # Term tip
 * A glossary definition on an ink plate under (or over) the word it explains: the term's name, one definition and a
 * caution-ruled link to the rules glossary, with an arrow at the word. It has no backdrop: the text that holds it closes it
 * (the mouse leaving word and plate, a tap elsewhere), so a tap outside reaches whatever is under it. Placement follows
 * `tipPlacement` in the screen's own pixels, drawn from where this element sits (put it inside a `position: relative` box
 * with no clipping between it and the page); the shared `AnchoredPlateController` measures on every update, a resize, a
 * scroll and any change in the size of the host, the anchor or the plate (a font or text reflow with no window event).
 *
 * Mount it only while a term is open.
 *
 * @element mc-term-tip
 * @prop anchor - The word the tip points at.
 * @attr heading - The term's name, already translated.
 * @attr body - The definition (with its source), already translated.
 * @attr link-label - The glossary link's words.
 * @attr link-stop - The link's focus stop key (`data-stop`).
 * @fires mc-term-link - A tap, or Enter on its stop, on the link.
 */
export class McTermTip extends LitElement implements McTermTipProps {
  static override styles = [McTermTipStyles];

  static override properties: PropertyDeclarations = {
    anchor: { attribute: false },
    heading: { type: String },
    body: { type: String },
    linkLabel: { type: String, attribute: "link-label" },
    linkStop: { type: String, attribute: "link-stop" },
  };

  declare anchor: Element | null;
  declare heading: string;
  declare body: string;
  declare linkLabel: string;
  declare linkStop: string;
  /** Where the plate was last placed (null: hidden). Not reactive: the plate is written straight to its style. */
  place: TermTipPlace | null = null;

  constructor() {
    super();
    this.anchor = null;
    this.heading = "";
    this.body = "";
    this.linkLabel = "";
    this.linkStop = "";
  }

  /** Coordinates here are the viewport's in layout pixels, turned into offsets from this element's own corner. */
  protected readonly anchored = new AnchoredPlateController(this, {
    plate: () => this.renderRoot.querySelector(".plate"),
    anchor: () => this.anchor,
    measure: () => this.#measure(),
  });

  /** Settles the plate where `tipPlacement` says, as offsets from this element's own corner. */
  #measure(): void {
    const plate = this.renderRoot.querySelector<HTMLElement>(".plate");
    if (!plate) return;
    const target = this.anchored.anchorRect();
    if (!target) {
      // The anchor is gone (or was never set): nothing to point at, so the plate is hidden until there is one.
      this.place = null;
      plate.style.visibility = "hidden";
      return;
    }
    const origin = this.getBoundingClientRect();
    // The window and both boxes are in screen pixels; the plate is placed in the layout pixels it is drawn from.
    const scale = layoutScale(plate);
    const screen = { x: 0, y: 0, width: window.innerWidth / scale.x, height: window.innerHeight / scale.y };
    const width = tipWidthFor(screen.width);
    plate.style.width = `${width}px`;
    const laid = tipPlacement(
      {
        x: target.x / scale.x,
        y: target.y / scale.y,
        width: target.width / scale.x,
        height: target.height / scale.y,
      },
      plate.offsetHeight,
      screen,
      width,
    );
    const next: TermTipPlace = {
      x: laid.panel.x - origin.x / scale.x,
      y: laid.panel.y - origin.y / scale.y,
      width,
      arrowX: laid.arrowX - laid.panel.x - TIP_ARROW,
      above: laid.above,
      arrow: laid.arrow,
    };
    if (samePlacement(this.place, next)) {
      plate.style.visibility = "";
      return;
    }
    this.place = next;
    // Straight to the plate's style, not through reactive state: a measure after render must not cost a second render.
    plate.style.left = `${next.x}px`;
    plate.style.top = `${next.y}px`;
    plate.style.width = `${next.width}px`;
    plate.style.visibility = "";
    plate.dataset.above = next.above ? "true" : "false";
    const arrow = this.renderRoot.querySelector<HTMLElement>(".arrow");
    if (arrow) {
      arrow.style.display = next.arrow ? "" : "none";
      arrow.style.left = `${next.arrowX}px`;
    }
  }

  readonly #link = (): void => {
    this.dispatchEvent(new CustomEvent(TERM_LINK_EVENT, { bubbles: true, composed: true }));
  };

  override render() {
    return html`<div class="plate" data-above="false" style="left: 0px; top: 0px; visibility: hidden">
      <span class="arrow" style="display: none"></span>
      <h3 class="heading">${this.heading}</h3>
      <p class="body">${this.body}</p>
      <button
        type="button"
        class="link"
        tabindex="-1"
        data-stop=${this.linkStop || nothing}
        ${tapped(this.#link, undefined, { click: true })}
      >
        ${this.linkLabel}
      </button>
    </div>`;
  }
}
