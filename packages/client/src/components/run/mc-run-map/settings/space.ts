import { nothing, svg } from "lit";
import type { MapScenery } from "./setting.js";

/** Fixed stars, as shares of the stage and a radius, from a small repeatable sequence: the same sky on every visit. */
const STARS: readonly { readonly x: number; readonly y: number; readonly r: number }[] = (() => {
  let seed = 1688;
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => ({ x: next(), y: next(), r: 0.5 + next() ** 4 * 1.8 }));
})();
const STAR_GROUPS = ["a", "b", "c"] as const;

/** Deep space: stars that twinkle in turn, and the rings of a chart round every issue. */
export const space: MapScenery = ({ width, height, nodes }, places) =>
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
