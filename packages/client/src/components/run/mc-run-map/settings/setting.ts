import { css, type CSSResult, type SVGTemplateResult } from "lit";
import type { MapLayout } from "../../../../view/campaign-map-layout.js";
import type { MapPlaceModel } from "../../run-map.types.js";

/**
 * What a campaign's map is drawn over: the picture under its route, in an SVG the size of the stage, and its styles. The
 * drawing is put inside `<g class="scenery <setting>">`, so its rules start with `.<setting>` and reach no other map; its
 * sky, route and the crew's way of travelling are `:host([setting="<setting>"])` rules. Animations in the scenery stop by
 * themselves when nothing may move (`SceneryStyles`); one on the crew has to ask for `:not([still])`.
 */
export interface MapSettingArt {
  readonly draw: (layout: MapLayout, places: readonly MapPlaceModel[]) => SVGTemplateResult;
  readonly styles: CSSResult;
}

/** Shared by every setting: lit windows, and nothing moving when nothing may. */
export const SceneryStyles = css`
  .panes {
    fill: #ffd98a;
    opacity: 0.85;
  }
  .panes.dim {
    opacity: 0.4;
  }
  .flicker {
    animation: map-flicker 5s steps(1) infinite;
  }
  .flicker.late {
    animation-duration: 7s;
  }
  @keyframes map-flicker {
    0%,
    100% {
      opacity: 0.85;
    }
    40% {
      opacity: 0.1;
    }
    70% {
      opacity: 0.6;
    }
  }
  :host([still]) .scenery * {
    animation: none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .scenery * {
      animation: none !important;
    }
  }
`;
