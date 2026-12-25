/**
 * The ground a campaign map (#1688) is drawn over: a stretch of it behind each place, and the shapes that stand on it, as SVG
 * path data. Pure, in the layout's own pixels, and the same on every visit.
 */
import type { MapLayout, MapNode } from "./campaign-map-layout.js";

/** One place's stretch of ground: on a wide map a column down to the foot, on a tall one a strip across the stage. */
export interface MapGround {
  readonly left: number;
  readonly right: number;
  /** Where things on it stand, and how high they may reach. */
  readonly base: number;
  readonly top: number;
  /** How far down it is filled: behind the strips below it on a tall map, so no sky shows between them. */
  readonly foot: number;
  readonly node: MapNode;
}

export type Random = () => number;

/** A small repeatable sequence of numbers from 0 to 1. */
export function randomOf(seed: number): Random {
  let state = (seed * 7919 + 1) % 2147483647;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const n = (value: number): string => String(Math.round(value * 10) / 10);

export function groundsOf(layout: Pick<MapLayout, "shape" | "width" | "height" | "nodes">): readonly MapGround[] {
  const { shape, width, height, nodes } = layout;
  return nodes.map((node, index): MapGround => {
    const before = nodes[index - 1];
    const after = nodes[index + 1];
    if (shape === "wide") {
      // A stretch runs a little into the next, so no seam shows.
      const lap = width * 0.03;
      return {
        left: before ? (before.x + node.x) / 2 - lap : 0,
        right: after ? (after.x + node.x) / 2 + lap : width,
        base: height,
        top: height * 0.34,
        foot: height,
        node,
      };
    }
    const step = height / nodes.length;
    const base = after ? node.y + step * 0.62 : height;
    return { left: 0, right: width, base, top: base - step * 1.05, foot: height, node };
  });
}

/** A mountain ridge from side to side, and the snow on its peaks. `reach` is how much of the ground's height it takes. */
export function ridgeOf(ground: MapGround, reach: number, peaks: number, random: Random) {
  const tall = (ground.base - ground.top) * reach;
  const wide = (ground.right - ground.left) / peaks;
  let body = `M${n(ground.left)} ${n(ground.foot)}V${n(ground.base - tall * 0.3)}`;
  let snow = "";
  for (let index = 0; index < peaks; index++) {
    const from = ground.left + index * wide;
    const peak = { x: from + wide * (0.35 + random() * 0.3), y: ground.base - tall * (0.6 + random() * 0.4) };
    const foot = ground.base - tall * (0.3 + random() * 0.2);
    body += ` L${n(peak.x)} ${n(peak.y)} L${n(from + wide)} ${n(foot)}`;
    // Snow down a third of each side, torn at the bottom.
    const cap = (foot - peak.y) * 0.4;
    const spread = wide * 0.18;
    snow +=
      `M${n(peak.x)} ${n(peak.y)} L${n(peak.x + spread)} ${n(peak.y + cap)} L${n(peak.x + spread * 0.35)} ${n(peak.y + cap * 0.7)}` +
      ` L${n(peak.x)} ${n(peak.y + cap * 1.15)} L${n(peak.x - spread * 0.4)} ${n(peak.y + cap * 0.7)} L${n(peak.x - spread)} ${n(peak.y + cap)}Z`;
  }
  return { body: `${body} L${n(ground.right)} ${n(ground.foot)}Z`, snow };
}

/** A row of buildings, their lit windows in two groups (one can flicker), and where their roofs are. */
export function skylineOf(ground: MapGround, reach: number, block: number, random: Random) {
  const tall = (ground.base - ground.top) * reach;
  let body = "";
  const windows = ["", ""];
  const roofs: { readonly x: number; readonly y: number; readonly width: number }[] = [];
  for (let x = ground.left; x < ground.right;) {
    const width = block * (0.7 + random() * 0.7);
    const y = ground.base - tall * (0.45 + random() * 0.55);
    body += `M${n(x)} ${n(ground.foot)}V${n(y)}h${n(width)}V${n(ground.foot)}Z`;
    // A setback on some, as New York builds them.
    if (random() > 0.55)
      body += `M${n(x + width * 0.25)} ${n(y)}v${n(-block * 0.35)}h${n(width * 0.5)}v${n(block * 0.35)}Z`;
    roofs.push({ x, y, width });
    const pane = Math.max(2.5, block * 0.075);
    for (let row = y + pane * 2.5; row < ground.base - pane; row += pane * 3)
      for (let column = x + pane * 1.6; column < x + width - pane * 1.5; column += pane * 2.4)
        if (random() > 0.62)
          windows[random() > 0.85 ? 1 : 0] += `M${n(column)} ${n(row)}h${n(pane)}v${n(pane * 1.5)}h${n(-pane)}Z`;
    x += width + block * 0.04;
  }
  return { body, windows, roofs };
}
