import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles, type PressSemantics } from "@mc/ui";
import { ModStorePress } from "../shared/ModStorePress.js";
import type { ModStoreEventDetail } from "../shared/mod-store-events.types.js";
import { tilePressOf, tileSemanticsOf } from "../shared/mod-store-select.js";
import { McPackFeatureStyles } from "./mc-pack-feature.styles.js";
import type { McPackFeatureProps, PackFeatureModel } from "./mc-pack-feature.types.js";

/**
 * # Featured box set
 * The banner at the top of the store's grid that shows off a box set: its cover art twice (blown up and darkened behind,
 * whole at the left), the "Featured box set" tag, the name in display type, the summary, what one install brings and the
 * state chip. It is a pack tile in all but size: the same focus stop (`tile:<pack id>`) and a tap, or the focus route's
 * Enter, opens the pack's page (in Select mode it toggles the pack's pick, as a tile does).
 *
 * @element mc-pack-feature
 * @fires mc-mod-store - `{ type: "open-pack", id }`.
 */
export class McPackFeature extends ModStorePress implements McPackFeatureProps {
  static override styles = [ThemeStyles, McPackFeatureStyles];

  static override properties: PropertyDeclarations = {
    ...ModStorePress.properties,
    feature: { attribute: false },
  };

  declare feature: PackFeatureModel | null;

  constructor() {
    super();
    this.feature = null;
  }

  protected override pressed(): ModStoreEventDetail | null {
    return tilePressOf(this.feature);
  }

  protected override semantics(): PressSemantics {
    return tileSemanticsOf(this.feature);
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("feature") && this.feature) {
      this.stop = `tile:${this.feature.id}`;
      this.setAttribute("data-key", this.stop);
    }
    if (changed.has("feature")) {
      this.disabled = this.feature?.select?.selectable === false;
      this.toggleAttribute("dim", this.disabled);
      this.toggleAttribute("checked", this.feature?.select?.checked === true);
    }
  }

  #picture(feature: PackFeatureModel, fit: "cover" | "contain", className: string) {
    const { thumb } = feature;
    const subject = { x: 0.5, y: 0.3, centered: false };
    return html`<mc-picture-tile
      class=${className}
      .src=${thumb.src ?? ""}
      .picture=${thumb.retry ? { src: thumb.src, retry: thumb.retry, cover: subject } : null}
      .missing=${feature.letter}
      .letter=${className === "art"}
      .fit=${fit}
      .subject=${subject}
      .frame=${0}
      .ground=${"spent"}
    ></mc-picture-tile>`;
  }

  override render() {
    const feature = this.feature;
    if (!feature) return nothing;
    return html`<div class="banner">
      ${feature.thumb.src ? this.#picture(feature, "cover", "backdrop") : nothing}
      <div class="shade"></div>
      <div class="art">${this.#picture(feature, feature.thumb.fit === "contain" ? "contain" : "cover", "art")}</div>
      <div class="text">
        <span class="eyebrow">★ ${feature.eyebrow}</span>
        <div class="heading">${feature.name}</div>
        <div class="meta">${feature.meta}</div>
        ${feature.summary ? html`<div class="summary">${feature.summary}</div>` : nothing}
        <div class="footline">
          <span class="contents">${feature.contents}</span>
          <span class="badge ${feature.solid ? "solid" : ""}">${feature.badge}</span>
        </div>
      </div>
    </div>`;
  }
}
