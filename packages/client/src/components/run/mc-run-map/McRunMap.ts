import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { isShortMap, mapLayoutOf, type MapLayout, type MapNode } from "../../../view/campaign-map-layout.js";
import "../../campaign/mc-page-crop/mc-page-crop.js";
import { EntranceController } from "../../campaign/shared/entrance.controller.js";
import { RUN_FEATURE } from "../run.feature.js";
import type { MapPlaceLook, MapPlaceModel, RunMapModel } from "../run-map.types.js";
import type { RunEvent } from "../run.types.js";
import { McRunMapStyles } from "./mc-run-map.styles.js";

/** The size the map is laid out at until it has been measured. */
const UNMEASURED = { width: 1024, height: 600 } as const;

/** When the route has drawn itself to the crew, and when their hop there is over. */
const ROUTE_MS = 1100;
const ENTRANCE_MS = 2050;

/** Fixed stars, as shares of the stage and a radius, from a small repeatable sequence: the same sky on every visit. */
const STARS: readonly { readonly x: number; readonly y: number; readonly r: number }[] = (() => {
  let seed = 1688;
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => ({ x: next(), y: next(), r: 0.5 + next() ** 4 * 1.8 }));
})();
const STAR_GROUPS = ["a", "b", "c"] as const;

const MARKS: Readonly<Record<MapPlaceLook, string>> = {
  won: "M4 12l5 6L20 6",
  passed: "M4 12l5 6L20 6",
  lost: "M5 5l14 14M19 5L5 19",
  next: "M12 4v10M12 19.5v.5",
  sealed: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  later: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  shut: "M5 12h14",
  unknown: "M5 12h14",
  open: "M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0",
};

/** Places the crew has been, or is at. */
const lit = (look: MapPlaceLook): boolean => look !== "sealed" && look !== "later";

/**
 * # Run map
 * A campaign as a map (#1688): every issue is a porthole onto its own page, the Market is a place between them, and the
 * route fills in as far as the crew has flown. Each place shows how it stands by its look, a mark on its rim and a word;
 * a press selects it, and the plate under the map (`mc-run-plate`) says the rest. The crew are the run's own heroes.
 *
 * On arriving, the route draws itself, the places light up along it and the crew flies in to where they are
 * (`EntranceController`: any input ends it at once). With less motion asked for, everything is simply there.
 *
 * It measures itself (`view/campaign-map-layout.ts` does the sums), and scrolls when its box is too small for the map.
 *
 * @element mc-run-map
 * @prop model - `RunMapModel`.
 * @attr short - Set while the box is short: the places show their names alone.
 * @attr still - Set from the model: nothing moves.
 * @fires mc-run - `RunEvent` `place`.
 */
export class McRunMap extends LitElement {
  static override styles = [ThemeStyles, McRunMapStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    box: { state: true },
    short: { type: Boolean, reflect: true },
    still: { type: Boolean, reflect: true },
  };

  declare model: RunMapModel | null;
  declare box: { readonly width: number; readonly height: number } | null;
  declare short: boolean;
  declare still: boolean;
  readonly #relay = new FeatureRelay<RunEvent>(this, RUN_FEATURE);
  readonly #entrance = new EntranceController(this, { durationMs: ENTRANCE_MS });
  #observer: ResizeObserver | null = null;
  #watched: HTMLElement | null = null;
  /** The box and place last brought into view. */
  #shown = { box: "", place: "" };

  constructor() {
    super();
    this.model = null;
    this.box = null;
    this.short = false;
    this.still = false;
  }

  /** What the stick and the page keys scroll. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === "undefined") return;
    this.#observer = new ResizeObserver(() => this.#measure());
    this.#observer.observe(this);
  }

  override disconnectedCallback(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#watched = null;
    super.disconnectedCallback();
  }

  #measure(): void {
    // The scroller's own size: a scrollbar down its side takes some of it.
    const { clientWidth: width, clientHeight: height } = this.scroller ?? this;
    if (width <= 0 || height <= 0) return;
    if (this.box?.width !== width || this.box.height !== height) this.box = { width, height };
  }

  protected override willUpdate(): void {
    this.short = this.box !== null && isShortMap(this.box.width, this.box.height);
    this.still = this.model?.reducedMotion ?? false;
  }

  protected override updated(): void {
    const view = this.scroller;
    if (view && view !== this.#watched) {
      this.#watched = view;
      this.#observer?.observe(view);
    }
    if (!this.model || !this.box) return;
    this.#entrance.play(this.model.reducedMotion || this.model.returning);
    const key = `${this.box.width}x${this.box.height}`;
    const { places, selected } = this.model;
    const node = this.#layout(this.model).nodes[places.findIndex((place) => place.id === selected)];
    const { box, place } = this.#shown;
    if (!node || !view || (box === key && place === selected)) return;
    this.#shown = { box: key, place: selected };
    // A place pressed on the map is under the finger already: only one out of sight ("Back to the crew") moves it.
    const x = node.x - view.scrollLeft;
    const y = node.y - view.scrollTop;
    if (box === key && x > 0 && x < this.box.width && y > 0 && y < this.box.height) return;
    view.scrollLeft = node.x - this.box.width / 2;
    view.scrollTop = node.y - this.box.height / 2;
  }

  #layout(m: RunMapModel): MapLayout {
    return mapLayoutOf(this.box ?? UNMEASURED, m.start, m.places, m.here);
  }

  #sky(m: RunMapModel, layout: MapLayout) {
    const { width, height, nodes } = layout;
    return html`${m.places.map((place, index) => {
        const node = nodes[index]!;
        return html`<div
          class=${`glow ${place.kind} ${lit(place.look) ? "lit" : ""}`}
          style=${styleMap({ ...this.#where(node), "--glow": place.glow, "--at": `${this.#delay(m, index)}ms` })}
        ></div>`;
      })}
      <svg class="sky" viewBox=${`0 0 ${width} ${height}`} aria-hidden="true">
        ${STAR_GROUPS.map(
          (group, turn) =>
            svg`<g class=${`stars ${group}`}>${STARS.filter((_, index) => index % 3 === turn).map(
              (star) => svg`<circle cx=${star.x * width} cy=${star.y * height} r=${star.r}></circle>`,
            )}</g>`,
        )}
        ${m.places.map((place, index) => {
          const node = nodes[index]!;
          return place.kind === "issue"
            ? svg`<circle class="ring" cx=${node.x} cy=${node.y} r=${node.r * 1.55}></circle>
                <circle class="ring" cx=${node.x} cy=${node.y} r=${node.r * 2.1}></circle>`
            : nothing;
        })}
        <path class="route ahead" d=${layout.ahead}></path>
        <path class="route trail" pathLength="1" d=${layout.flown}></path>
        <path class="route flown" pathLength="1" d=${layout.flown}></path>
      </svg>`;
  }

  #where(node: MapNode): Record<string, string> {
    return { "--x": `${node.x}px`, "--y": `${node.y}px`, "--r": `${node.r}px` };
  }

  /** A place lights up as the route reaches it; those still ahead follow, one after another. */
  #delay(m: RunMapModel, index: number): number {
    return index <= m.here
      ? 200 + Math.round(((ROUTE_MS - 300) * (index + 1)) / (m.here + 1))
      : ROUTE_MS + (index - m.here) * 60;
  }

  #place(m: RunMapModel, place: MapPlaceModel, index: number, layout: MapLayout) {
    const node = layout.nodes[index]!;
    const here = index === m.here;
    // A place's words may take the room beside it, which on a tall map is the half of the screen it is on.
    const tag = layout.shape === "wide" ? Math.max(node.r * 2.2, layout.width * 0.175) : layout.width * 0.46;
    const name = place.kind === "issue" ? Math.min(20, Math.max(15, node.r * 0.24)) : 15;
    return html`<button
      type="button"
      class=${`place ${place.kind} ${place.look}`}
      style=${styleMap({
        ...this.#where(node),
        "--glow": place.glow,
        "--tag": `${tag}px`,
        "--name": `${name}px`,
        "--at": `${this.#delay(m, index)}ms`,
      })}
      data-stop=${`place:${place.id}`}
      aria-label=${here ? `${place.label}. ${m.hereLabel}` : place.label}
      aria-pressed=${m.selected === place.id ? "true" : "false"}
      @click=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "place", placeId: place.id });
      }}
    >
      <span class="port">
        ${here ? html`<span class="orbit"></span>` : nothing}
        <span class="lens"
          >${
            place.art.kind === "page"
              ? html`<mc-page-crop .src=${place.art.src} .crop=${place.art.crop}></mc-page-crop>`
              : place.art.src
                ? html`<img alt="" src=${place.art.src} />`
                : nothing
          }</span
        >
        <span class="mark"
          ><svg viewBox="0 0 24 24" aria-hidden="true"><path d=${MARKS[place.look]}></path></svg
        ></span>
      </span>
      <span class="tag"
        ><span class="name">${place.number === null ? place.name : `${place.number}. ${place.name}`}</span
        ><span class="line">${place.line}</span></span
      >
    </button>`;
  }

  #crew(m: RunMapModel, layout: MapLayout) {
    const face = Math.min(44, Math.max(28, layout.nodes[m.here]!.r * 0.52));
    return html`<div
      class=${layout.beside ? "crew beside" : "crew"}
      style=${styleMap({ "offset-path": `path("${layout.flight}")`, "--face": `${face}px` })}
      aria-hidden="true"
    >
      <span class="ship"
        ><span class="flame"></span>${m.crew.map(
          (hero) =>
            html`<span class="face"
              >${
                hero.picture
                  ? html`<mc-picture-tile .picture=${hero.picture} .frame=${0} ground="ink"></mc-picture-tile>`
                  : hero.name.slice(0, 1)
              }</span
            >`,
        )}</span
      >
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m || m.places.length === 0) return nothing;
    const layout = this.#layout(m);
    return html`<div class="scroll">
      <div
        class="stage"
        role="group"
        aria-label=${m.label}
        style=${styleMap({ width: `${layout.width}px`, height: `${layout.height}px` })}
      >
        ${this.#sky(m, layout)}
        ${repeat(
          m.places,
          (place) => place.id,
          (place, index) => this.#place(m, place, index, layout),
        )}
        ${this.#crew(m, layout)}
      </div>
    </div>`;
  }
}
