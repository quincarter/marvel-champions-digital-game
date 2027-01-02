import { glyphLabelShift, ThemeStyles } from "@mc/ui";
import { html, nothing, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { prefersLessMotion } from "../../../components/campaign/shared/entrance.controller.js";
import "../../../components/table-view/mc-layout-options/mc-layout-options.js";
import "../../../components/table-view/mc-layout-picker/mc-layout-picker.js";
import { TABLE_VIEW_FEATURE } from "../../../components/table-view/table-view.feature.js";
import type {
  TableViewChoice,
  TableViewEventDetail,
  TableViewPageModel,
} from "../../../components/table-view/table-view.types.js";
import { FeatureElement } from "../../../dom/feature-element.js";
import { McTableViewPageStyles } from "./mc-table-view-page.styles.js";

const SLIDE: KeyframeAnimationOptions = { duration: 320, easing: "cubic-bezier(.3,.8,.3,1)" };
/** The least room under the table for the line to stand in. */
const LIVE_ROOM = 44;

/**
 * # Table view
 * The panel beside the live table: the layouts, "All display settings" and Done. The page is the whole screen but draws
 * only the panel (`fit.panelRect`) and, beside a side panel, the line under the table; the rest is clear and takes no
 * press. A side panel slides in from the right, a sheet from below; `leave()` slides it out again.
 *
 * @element mc-table-view-page
 * @prop model - `TableViewPageModel`, in the screen's own coordinates (the page fills the screen).
 * @prop reducedMotion - The game's own reduced-motion setting (the system's is read too): no slide. Set it before the
 *   model.
 * @attr panel - side | sheet (reflected from the model's fit).
 * @fires mc-table-view - `TableViewEventDetail`: a layout, "All display settings", Done.
 */
export class McTableViewPage extends FeatureElement<TableViewEventDetail> {
  static override styles = [ThemeStyles, McTableViewPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    reducedMotion: { type: Boolean, attribute: "reduced-motion" },
    panel: { type: String, reflect: true },
  };

  declare model: TableViewPageModel | null;
  declare reducedMotion: boolean;
  declare panel: "side" | "sheet";

  protected override readonly feature = TABLE_VIEW_FEATURE;
  /** The layout tiles' `mc-pressed` is already `{ type: "layout", id }`. */
  protected override readonly pressRelay = {};

  #entered = false;
  #leaving: Promise<void> | null = null;

  constructor() {
    super();
    this.model = null;
    this.reducedMotion = false;
    this.panel = "side";
  }

  /** Slides the panel out and takes no more presses; at once under reduced motion. The owner then removes the page. */
  leave(): Promise<void> {
    this.#leaving ??= this.#slideOut();
    return this.#leaving;
  }

  async #slideOut(): Promise<void> {
    const panel = this.renderRoot.querySelector<HTMLElement>(".panel");
    if (!panel) return;
    panel.inert = true;
    this.renderRoot.querySelector(".live")?.remove();
    if (prefersLessMotion(this.reducedMotion)) return;
    const slide = panel.animate?.([{ transform: "none" }, { transform: this.#away() }], { ...SLIDE, fill: "forwards" });
    // A cancelled animation (the page removed mid-slide) has left all the same.
    await slide?.finished.catch(() => undefined);
  }

  /** The panel's scrolling body (the stick moves it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** Where the panel is when it is off the screen. */
  #away(): string {
    return this.panel === "side" ? "translateX(100%)" : "translateY(100%)";
  }

  protected override willUpdate(): void {
    if (this.model) this.panel = this.model.fit.panel;
  }

  protected override updated(): void {
    if (this.#entered || !this.model) return;
    this.#entered = true;
    if (prefersLessMotion(this.reducedMotion)) return;
    this.renderRoot
      .querySelector<HTMLElement>(".panel")
      ?.animate?.([{ transform: this.#away() }, { transform: "none" }], SLIDE);
  }

  #live(model: TableViewPageModel) {
    const { panel, panelRect, table } = model.fit;
    if (panel !== "side" || this.#leaving) return nothing;
    const top = table.y + panelRect.height * table.scale;
    const room = panelRect.height - top;
    if (room < LIVE_ROOM) return nothing;
    const box = { top: `${top}px`, width: `${panelRect.x}px`, height: `${room}px` };
    return html`<p class="live" style=${styleMap(box)}>${model.live}</p>`;
  }

  #done(model: TableViewPageModel) {
    const glyph = model.doneGlyph;
    return html`<div class="done" style=${styleMap({ "--mc-label-shift": `${glyphLabelShift(glyph ?? undefined)}px` })}>
      <mc-button
        kind="primary"
        display
        data-stop="done"
        .label=${model.doneLabel}
        @mc-press=${() => this.emit({ type: "done" })}
      ></mc-button>
      ${glyph ? html`<mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>` : nothing}
    </div>`;
  }

  #choice(choice: TableViewChoice | null) {
    if (!choice) return nothing;
    return html`<mc-segments
      page
      class="choice"
      .heading=${choice.title}
      .detail=${choice.detail}
      .options=${choice.cells}
    ></mc-segments>`;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const { panelRect, panel } = model.fit;
    const box = {
      left: `${panelRect.x}px`,
      top: `${panelRect.y}px`,
      width: `${panelRect.width}px`,
      height: `${panelRect.height}px`,
    };
    const side = panel === "side";
    const allSettings = html`<mc-button
      class="all-settings"
      data-stop="all-settings"
      plain
      wrap
      .label=${model.allSettingsLabel}
      @mc-press=${() => this.emit({ type: "all-settings" })}
    ></mc-button>`;
    return html`${this.#live(model)}
      <div class="panel" role="dialog" aria-labelledby="title" style=${styleMap(box)}>
        <header>
          <h2 id="title">${model.title}</h2>
          ${side ? nothing : this.#done(model)}
        </header>
        <div class="body">
          <section aria-labelledby="layout-heading">
            <h3 id="layout-heading">${model.layoutTitle}</h3>
            <mc-layout-picker .label=${model.layoutTitle} .choices=${model.choices}></mc-layout-picker>
            <p class="note" role="status">${model.note}</p>
          </section>
          <mc-layout-options
            stop-prefix="option:"
            layout-id=${model.choices.find((choice) => choice.selected)?.id ?? ""}
            language=${model.language}
          ></mc-layout-options>
          ${this.#choice(model.minions)}${this.#choice(model.stacks)}${this.#choice(model.forms)}${this.#choice(model.labels)}
        </div>
        <footer>${allSettings}${side ? this.#done(model) : nothing}</footer>
      </div>`;
  }
}
