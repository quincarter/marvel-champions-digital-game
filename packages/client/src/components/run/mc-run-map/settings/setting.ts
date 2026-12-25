import { css, svg, type CSSResult, type SVGTemplateResult } from "lit";
import type { MapLayout } from "../../../../view/campaign-map-layout.js";
import { randomOf } from "../../../../view/campaign-map-scenery.js";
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

/** A rectangle as path data, from its four edges. */
export const boxPath = (left: number, top: number, right: number, base: number): string =>
  `M${left} ${top}H${right}V${base}H${left}Z`;

interface SkyBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly base: number;
}

/** Stars scattered over a piece of sky, the same on every visit, twinkling in three turns. */
export function starsIn({ left, right, top, base }: SkyBox, seed: number, many: number): readonly SVGTemplateResult[] {
  const random = randomOf(seed);
  return Array.from({ length: many }, (_, index) => {
    const [x, y] = [left + random() * (right - left), top + random() * (base - top)];
    return svg`<circle class=${`star t${index % 3}`} cx=${x} cy=${y} r=${0.7 + random() * 1.5}></circle>`;
  });
}

/** Shared by every setting: stars, lit windows, and nothing moving when nothing may. */
export const SceneryStyles = css`
  .star {
    fill: #fff6df;
    animation: map-twinkle 4s ease-in-out var(--from, 0s) infinite;
  }
  .t1 {
    --from: 0.9s;
  }
  .t2 {
    --from: 1.8s;
  }
  @keyframes map-twinkle {
    50% {
      opacity: 0.35;
    }
  }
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
