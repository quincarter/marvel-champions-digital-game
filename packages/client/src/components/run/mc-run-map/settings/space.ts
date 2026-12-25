import { css, nothing, svg } from "lit";
import type { MapSettingArt } from "./setting.js";

/** Fixed stars, as shares of the stage and a radius, from a small repeatable sequence: the same sky on every visit. */
const STARS: readonly { readonly x: number; readonly y: number; readonly r: number }[] = (() => {
  let seed = 1688;
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => ({ x: next(), y: next(), r: 0.5 + next() ** 4 * 1.8 }));
})();
const STAR_GROUPS = ["a", "b", "c"] as const;

/** Deep space: stars that twinkle in turn, and the rings of a chart round every issue. */
const draw: MapSettingArt["draw"] = ({ width, height, nodes }, places) =>
  svg`${STAR_GROUPS.map(
    (group, turn) =>
      svg`<g class=${`stars ${group}`}>${STARS.filter((_, index) => index % 3 === turn).map(
        (star) => svg`<circle cx=${star.x * width} cy=${star.y * height} r=${star.r}></circle>`,
      )}</g>`,
  )}${places.map((place, index) => {
    const node = nodes[index]!;
    return place.kind === "issue"
      ? svg`<circle class="ring" cx=${node.x} cy=${node.y} r=${node.r * 1.55}></circle>
          <circle class="ring" cx=${node.x} cy=${node.y} r=${node.r * 2.1}></circle>`
      : nothing;
  })}`;

const styles = css`
  :host([setting="space"]) .stage {
    background:
      radial-gradient(120% 90% at 20% 0%, #1c1440 0%, transparent 60%),
      radial-gradient(110% 100% at 90% 100%, #06283a 0%, transparent 62%), var(--space);
  }
  .space .stars {
    fill: var(--starlight);
    animation: space-twinkle 6s ease-in-out var(--twinkle-from, 0s) infinite;
  }
  .space .stars.b {
    --twinkle-from: -2.4s;
  }
  .space .stars.c {
    --twinkle-from: -4.1s;
  }
  .space .ring {
    fill: none;
    stroke: var(--starlight);
    stroke-width: 1;
    opacity: 0.1;
  }
  @keyframes space-twinkle {
    50% {
      opacity: 0.35;
    }
  }
`;

export const space: MapSettingArt = { draw, styles };
