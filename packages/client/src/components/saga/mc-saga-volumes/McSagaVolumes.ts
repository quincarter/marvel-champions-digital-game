import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../mc-saga-row/mc-saga-row.js";
import "../mc-saga-tile/mc-saga-tile.js";
import { SAGA_FEATURE } from "../saga.feature.js";
import type { SagaEvent, SagaVolumeModel, SagaVolumesModel } from "../saga.types.js";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { McSagaVolumesStyles } from "./mc-saga-volumes.styles.js";

/**
 * # Saga volumes
 * The shelf's tiles or rows, keyed by volume so a redraw keeps each one's place. A pack's own campaigns come last under a heading.
 * Wide, the list is its own scroller (three rows of tiles fill it; the rest scroll) and a quiet "scroll for more" line shows while
 * there is more below; `inline` leaves the scrolling to the page. A tap on a volume raises `mc-saga` `volume`.
 *
 * @element mc-saga-volumes
 * @prop model - `SagaVolumesModel`.
 * @attr inline - The page scrolls.
 * @fires mc-saga - `{ type: "volume", number }`.
 */
export class McSagaVolumes extends LitElement {
  static override styles = [ThemeStyles, CampaignTextStyles, McSagaVolumesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    inline: { type: Boolean, reflect: true },
    more: { state: true },
  };

  declare model: SagaVolumesModel | null;
  declare inline: boolean;
  declare more: boolean;
  #resize: ResizeObserver | null = null;

  constructor() {
    super();
    this.model = null;
    this.inline = false;
    this.more = false;
    // A tap on a tile or a row (their `mc-pressed`) leaves as one `mc-saga`.
    new FeatureRelay<SagaEvent>(this, SAGA_FEATURE);
  }

  /** The list's own scroller (null when the page scrolls). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".list");
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(() => this.#measure());
      this.#resize.observe(this);
    }
  }

  override disconnectedCallback(): void {
    this.#resize?.disconnect();
    this.#resize = null;
    super.disconnectedCallback();
  }

  protected override updated(): void {
    this.#measure();
  }

  /** Whether there is more list below the view: what the "scroll for more" cue says. */
  #measure = (): void => {
    const list = this.scroller;
    this.more =
      !!list &&
      !this.inline &&
      list.scrollHeight > list.clientHeight + 1 &&
      list.scrollTop + list.clientHeight < list.scrollHeight - 4;
  };

  #volume(volume: SagaVolumeModel, tiles: boolean) {
    return tiles
      ? html`<mc-saga-tile .model=${volume}></mc-saga-tile>`
      : html`<mc-saga-row .model=${volume}></mc-saga-row>`;
  }

  #group(volumes: readonly SagaVolumeModel[], tiles: boolean) {
    return html`<div class="grid">
      ${repeat(
        volumes,
        (volume) => volume.number,
        (volume) => this.#volume(volume, tiles),
      )}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    this.style.setProperty("--columns", String(m.view === "grid" ? m.columns : 1));
    this.toggleAttribute("fit", m.fit && m.view === "grid");
    const tiles = m.view === "grid";
    return html`<div class="list" @scroll=${this.#measure}>
        ${this.#group(m.volumes, tiles)}
        ${
          m.custom.length > 0
            ? html`<mc-section-header class="custom" label=${m.customHeading} .size=${14}></mc-section-header
                >${this.#group(m.custom, tiles)}`
            : nothing
        }
      </div>
      ${this.more ? html`<p class="more label">${m.more.toLocaleUpperCase()}</p>` : nothing}`;
  }
}
