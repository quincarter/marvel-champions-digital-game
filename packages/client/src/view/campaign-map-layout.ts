/**
 * Where the campaign map (#1688) puts everything at a size: the stage, each place's centre and radius, the route through
 * them and the crew's flight to where they are. Pure, in CSS pixels.
 *
 * A box wider than it is tall gets the wide map, left to right; any other the tall one, top to bottom. A box too small for
 * every place to be read gets a larger stage, which scrolls.
 */
import type { MapPoint, MapSpot } from "../campaign/maps/campaign-map.js";

export type MapShape = "wide" | "tall";

export interface MapLayoutPlace {
  readonly kind: "issue" | "market";
  readonly spot: MapSpot;
}

export interface MapNode {
  readonly x: number;
  readonly y: number;
  /** The porthole's radius. */
  readonly r: number;
}

export interface MapLayout {
  readonly shape: MapShape;
  readonly width: number;
  readonly height: number;
  readonly nodes: readonly MapNode[];
  /** The middle of the place the crew is at, or where they start from. */
  readonly home: MapPoint;
  /** The route already flown, up to `here`, and the rest of it, as SVG path data. */
  readonly flown: string;
  readonly ahead: string;
  /** The crew's hop from the place before to `here`, both ends on the rim of a porthole. */
  readonly flight: string;
  /** The crew stands to the right of `here`, so the flight ends at their left edge rather than their middle. */
  readonly beside: boolean;
  /** The size of one of the crew's faces. */
  readonly face: number;
}

/** A wide map is never narrower, nor a tall one's place nearer the next, than these: below them it scrolls. */
const MIN_WIDE = 820;
const TALL_STEP = 104;
/** The same with no Market between issues: every place is then a full one, over the caption of the one two before it. */
const TALL_ISSUE_STEP = 118;

/** Kept clear under a tall map's last place, whose name can take two lines. */
const TALL_FOOT = 32;

/** How far off a porthole's rim the crew stands. */
const PERCH = 12;

/** How near the side of the stage they come. */
const EDGE = 4;

/** The crew's width in faces: the flame, the first face, and what each one after it adds (`mc-run-map.styles.ts`). */
export const crewWidthOf = (heroes: number, face: number): number => (0.86 + 0.72 * heroes) * face;

export const mapShapeOf = (width: number, height: number): MapShape => (width > height * 1.1 ? "wide" : "tall");

/** A wide map with little height (a phone on its side): its places say only their names. */
export const isShortMap = (width: number, height: number): boolean =>
  height < 330 && mapShapeOf(width, height) === "wide";

const n = (value: number): string => String(Math.round(value * 10) / 10);
const at = (point: MapPoint): string => `${n(point.x)} ${n(point.y)}`;

/** One smooth curve through `points` (Catmull-Rom), as the Bezier segment that arrives at each point after the first. */
function curveOf(points: readonly MapPoint[]): readonly string[] {
  return points.slice(1).map((to, index) => {
    const from = points[index]!;
    const before = points[index - 1] ?? from;
    const after = points[index + 2] ?? to;
    const out = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const into = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return `C${at(out)} ${at(into)} ${at(to)}`;
  });
}

export function mapLayoutOf(
  size: { readonly width: number; readonly height: number },
  start: MapSpot,
  places: readonly MapLayoutPlace[],
  here: number,
  /** How many heroes the crew is. */
  heroes: number,
): MapLayout {
  const shape = mapShapeOf(size.width, size.height);
  const wide = shape === "wide";
  const width = wide ? Math.max(size.width, MIN_WIDE) : size.width;
  const step = places.some((place) => place.kind === "market") ? TALL_STEP : TALL_ISSUE_STEP;
  const height = wide ? size.height : Math.max(size.height, places.length * step + TALL_FOOT);
  const span = wide ? height : height - TALL_FOOT;
  // Issues are every other place, so one has two steps of the route to itself, its caption included.
  const radius = wide ? Math.min(width / 14, height * 0.19) : Math.min(width * 0.17, (span / places.length) * 0.58);
  const point = (spot: MapSpot): MapPoint => ({ x: spot[shape].x * width, y: spot[shape].y * span });
  const nodes = places.map((place, index): MapNode => {
    const share = place.kind === "market" ? 0.64 : index === here ? 1.12 : 1;
    return { ...point(place.spot), r: Math.round(radius * share) };
  });
  const from = point(start);
  const curve = curveOf([from, ...nodes]);
  // The crew stands on top of a place, or clear of the caption that is there: beside a Market on a short map, and on an
  // issue's far shoulder from the place before it on a tall one.
  const face = Math.min(44, Math.max(28, (nodes[here]?.r ?? 0) * 0.52));
  const short = isShortMap(size.width, size.height);
  const edge = crewWidthOf(heroes, face) / 2 + EDGE;
  const clamp = (x: number): number => Math.min(width - edge, Math.max(edge, x));
  /** Which way is away from the place before, whose caption is just above. */
  const side = (index: number): number => (nodes[index]!.x > (nodes[index - 1]?.x ?? width) ? 1 : -1);
  const perch = (index: number): MapPoint => {
    const node = nodes[index]!;
    const place = places[index]!;
    const reach = node.r + (short ? PERCH / 2 : PERCH);
    if (short && place.kind === "market") return { x: node.x + reach, y: node.y + node.r * 0.4 };
    return wide || place.kind === "market"
      ? { x: node.x, y: node.y - reach }
      : { x: clamp(node.x + side(index) * reach * Math.SQRT1_2), y: node.y - reach * Math.SQRT1_2 };
  };
  const target = nodes[here];
  let flight = "";
  // Not on their way anywhere yet: they stand where they start from.
  if (!target && places.length > 0) flight = `M${at(from)} L${at({ x: from.x + 0.1, y: from.y })}`;
  if (target) {
    const a = here === 0 ? from : perch(here - 1);
    const b = perch(here);
    const lift = Math.min(a.y, b.y) - radius * 0.5;
    flight = `M${at(a)} C${at({ x: a.x + (b.x - a.x) * 0.25, y: lift })} ${at({ x: a.x + (b.x - a.x) * 0.8, y: lift })} ${at(b)}`;
  }
  return {
    shape,
    width,
    height,
    nodes,
    home: nodes[here] ?? from,
    flown: [`M${at(from)}`, ...curve.slice(0, here + 1)].join(" "),
    ahead: target && here < nodes.length - 1 ? [`M${at(target)}`, ...curve.slice(here + 1)].join(" ") : "",
    flight,
    beside: short && places[here]?.kind === "market",
    face,
  };
}
