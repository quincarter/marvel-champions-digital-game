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

/** The box a map is laid out in. `shape` is for a box whose scrollbars take some of its size: they must not turn it. */
export interface MapSize {
  readonly width: number;
  readonly height: number;
  readonly shape?: MapShape;
}

export interface MapNode {
  readonly x: number;
  readonly y: number;
  /** The porthole's radius. */
  readonly r: number;
  /** The size its name is set in. */
  readonly name: number;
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

/** How far apart two places of a tall map are across it, at most, to be on the same side of the route. */
const SAME_SIDE = 0.2;

/** Kept clear under a tall map's last place, whose name can take two lines. */
const TALL_FOOT = 46;

/** How far off a porthole's rim the crew stands. */
const PERCH = 12;

/** How near the edge of the stage they come, and the ring round the place they are at. */
const EDGE = 4;

/** The size a place's name is set in: an issue's grows with its porthole. */
const nameSizeOf = (kind: MapLayoutPlace["kind"], r: number): number =>
  kind === "issue" ? Math.min(20, Math.max(15, r * 0.24)) : 15;

/**
 * How far a caption reaches under its porthole (`.tag` in `mc-run-map.styles.ts`): an issue's name can take two lines, a
 * Market's takes one, and the state is under it but on a short map.
 */
export const captionOf = (kind: MapLayoutPlace["kind"], r: number, short: boolean): number =>
  Math.ceil(nameSizeOf(kind, r) * 1.02 * (kind === "issue" ? 2 : 1) + (short ? 6 : 31));
/** The longest one, its name at its largest. */
const LONGEST_CAPTION = captionOf("issue", Infinity, false) + 1;

/** How far out from a place's middle the ring round it is, in radii of its porthole. */
export const RING = { issue: 1.2, market: 1.42 } as const;

/** How much of an issue's radius a Market has, and an issue the crew is at. */
const MARKET_SHARE = 0.64;
const HERE_SHARE = 1.12;

/** The crew's width in faces: the flame, the first face, and what each one after it adds (`mc-run-map.styles.ts`). */
export const crewWidthOf = (heroes: number, face: number): number => (0.86 + 0.72 * heroes) * face;

export const mapShapeOf = (width: number, height: number): MapShape => (width > height * 1.1 ? "wide" : "tall");

/**
 * A wide map with little height (a phone on its side, a low window): its places say only their names, since how they
 * stand would not fit between them and the foot.
 */
export const isShortMap = ({ width, height, shape = mapShapeOf(width, height) }: MapSize): boolean =>
  height < 460 && shape === "wide";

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
  size: MapSize,
  start: MapSpot,
  places: readonly MapLayoutPlace[],
  here: number,
  /** How many heroes the crew is. */
  heroes: number,
): MapLayout {
  const shape = size.shape ?? mapShapeOf(size.width, size.height);
  const wide = shape === "wide";
  const width = wide ? Math.max(size.width, MIN_WIDE) : size.width;
  const step = places.some((place) => place.kind === "market") ? TALL_STEP : TALL_ISSUE_STEP;
  // On a tall map the next place on the same side is under a place's caption: how near, as a share of the map's span.
  const nearest = Math.min(
    1,
    ...places.map(({ spot: { tall } }, index) => {
      const next = places.slice(index + 1).find(({ spot }) => Math.abs(spot.tall.x - tall.x) < SAME_SIDE);
      return next ? next.spot.tall.y - tall.y : 1;
    }),
  );
  /** A tall map's largest radius: two portholes, one with the crew at it, and the longest caption fit in that. */
  const tallRadiusIn = (span: number): number => (nearest * span - LONGEST_CAPTION) / (1 + HERE_SHARE);
  const radiusIn = (span: number): number =>
    wide ? Math.min(width / 14, span * 0.19) : Math.min(width * 0.17, tallRadiusIn(span));
  const short = isShortMap(size);
  const faceOn = (r: number): number => Math.min(44, Math.max(28, r * 0.52));
  /** How far above a place's middle the crew's own middle is while they are there. */
  const rise = (kind: MapLayoutPlace["kind"], r: number): number => {
    const reach = r + (short ? PERCH / 2 : PERCH);
    if (short && kind === "market") return r * -0.4;
    return wide || kind === "market" ? reach : reach * Math.SQRT1_2;
  };
  // What a place needs above its middle, for its ring and the crew, and below it, for its caption. Always sized as if
  // the crew were there, so the map does not move as they fly on.
  const largest = (kind: MapLayoutPlace["kind"], radius: number): number =>
    Math.round(radius * (kind === "market" ? MARKET_SHARE : HERE_SHARE));
  const above = (kind: MapLayoutPlace["kind"], r: number): number =>
    EDGE + Math.max(r * RING[kind], rise(kind, r) + faceOn(r) / 2);
  const below = (kind: MapLayoutPlace["kind"], r: number): number => r + captionOf(kind, r, short);
  /** What to keep clear above a tall map with `span` for its places, for the first of them to be whole. */
  const headIn = (span: number, radius: number): number =>
    Math.ceil(
      Math.max(
        0,
        ...places.map(({ kind, spot }) => {
          const { y } = spot.tall;
          return (above(kind, largest(kind, radius)) - y * span) / (1 - y);
        }),
      ),
    );
  // The least a tall map takes does not go by its width: a scrollbar narrows the box, and must not undo its own need.
  const least = places.length * step;
  const height = wide ? size.height : Math.max(size.height, least + TALL_FOOT + headIn(least, tallRadiusIn(least)));
  const room = wide ? height : height - TALL_FOOT;
  const head = wide ? 0 : headIn(room, radiusIn(room));
  const span = room - head;
  const radius = radiusIn(span);
  const point = (spot: MapSpot): MapPoint => ({ x: spot[shape].x * width, y: head + spot[shape].y * span });
  /** Where a place's middle is. A wide map cannot grow taller, so a place too near its top or foot moves in instead. */
  const middle = ({ kind, spot }: MapLayoutPlace): MapPoint => {
    const { x, y } = point(spot);
    if (!wide) return { x, y };
    const r = largest(kind, radius);
    return { x, y: Math.max(above(kind, r), Math.min(y, height - below(kind, r))) };
  };
  const nodes = places.map((place, index): MapNode => {
    const share = place.kind === "market" ? MARKET_SHARE : index === here ? HERE_SHARE : 1;
    const r = Math.round(radius * share);
    return { ...middle(place), r, name: nameSizeOf(place.kind, r) };
  });
  const from = point(start);
  const curve = curveOf([from, ...nodes]);
  // The crew stands on top of a place, or clear of the caption that is there: beside a Market on a short map, and on an
  // issue's far shoulder from the place before it on a tall one.
  const face = faceOn(nodes[here]?.r ?? 0);
  const edge = crewWidthOf(heroes, face) / 2 + EDGE;
  const clamp = (x: number): number => Math.min(width - edge, Math.max(edge, x));
  /** Which way is away from the place before, whose caption is just above. */
  const side = (index: number): number => (nodes[index]!.x > (nodes[index - 1]?.x ?? width) ? 1 : -1);
  const perch = (index: number): MapPoint => {
    const node = nodes[index]!;
    const place = places[index]!;
    const reach = node.r + (short ? PERCH / 2 : PERCH);
    const y = node.y - rise(place.kind, node.r);
    if (short && place.kind === "market") return { x: node.x + reach, y };
    return wide || place.kind === "market"
      ? { x: node.x, y }
      : { x: clamp(node.x + side(index) * reach * Math.SQRT1_2), y };
  };
  const target = nodes[here];
  let flight = "";
  // Not on their way anywhere yet: they stand where they start from.
  if (!target && places.length > 0) {
    const x = clamp(from.x);
    flight = `M${at({ x, y: from.y })} L${at({ x: x + 0.1, y: from.y })}`;
  }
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
