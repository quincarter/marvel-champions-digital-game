/**
 * Finds where a scan prints a stat's burst, so a changed number can be drawn exactly inside it (issue #659; the
 * shapes and the usual places were measured by bluefireF5ran). Every set of scans is cropped a little differently, and
 * a community card may print its stats somewhere else or not at all, so the picture itself is asked: near the usual
 * place, where do the burst's colour and the white line round it lie? Nothing there means nothing to draw into.
 *
 * Plain numbers over RGBA pixels: `art/printed-bursts.ts` reads them off the scan, once for each picture.
 */

export type BurstStat = "THW" | "SCH" | "ATK" | "DEF" | "REC";
export type StatCardKind = "hero" | "alter_ego" | "ally" | "enemy";

/** The stats a card of this kind prints as bursts. */
const burstStatsOf = (kind: StatCardKind): readonly BurstStat[] => Object.keys(USUAL[kind]) as BurstStat[];

/** Where a burst's picture goes, in fractions of the card: its middle and width of the width, its top of the height. */
export interface BurstSpot {
  readonly x: number;
  readonly top: number;
  readonly width: number;
}

/** A burst found on a scan. `bright`: printed in the stronger colours of the rebuilt cards, not the scans' own. */
export interface PrintedBurst extends BurstSpot {
  readonly bright: boolean;
}

/** The burst pictures' own box: the printed burst's outline lies in it at `BURST_PATH`. */
export const BURST_BOX = { x: 18, y: -4, width: 292, height: 211 } as const;

/** The outline as cubic curves: a start, then two handles and an end for each side. The foot is straight. */
const BURST_START = [67.5, 189] as const;
const BURST_CURVES = [
  [61.5, 177.3, 48, 167.8, 38, 160.5],
  [77.1, 139.4, 82, 113.6, 61, 74.5],
  [113, 81, 125.3, 69.4, 145.4, 24.5],
  [181.1, 78.6, 214, 60, 257.5, 35],
  [247.4, 86.6, 234, 100.7, 287.2, 135.6],
  [266.7, 150.9, 255.8, 166.4, 247.3, 189],
] as const;

/** The usual places on an English card, measured by bluefireF5ran. Other scans print theirs within `REACH` of these. */
const USUAL: Readonly<Record<StatCardKind, Partial<Record<BurstStat, BurstSpot>>>> = {
  hero: {
    THW: { x: 0.0895, top: 0.1421, width: 0.198 },
    ATK: { x: 0.0905, top: 0.2845, width: 0.198 },
    DEF: { x: 0.0906, top: 0.4267, width: 0.198 },
  },
  alter_ego: { REC: { x: 0.0954, top: 0.1413, width: 0.198 } },
  ally: {
    THW: { x: 0.1042, top: 0.1828, width: 0.2291 },
    ATK: { x: 0.1039, top: 0.3852, width: 0.2291 },
  },
  enemy: {
    SCH: { x: 0.0901, top: 0.1566, width: 0.198 },
    ATK: { x: 0.0893, top: 0.2842, width: 0.198 },
  },
};

/** The size the card is read at. */
export const READ_WIDTH = 313;
export const READ_HEIGHT = 450;
/** The part of it that can hold a burst. */
export const READ_BOX = { x: 0, y: 36, width: 88, height: 250 } as const;

/** RGBA pixels of `READ_BOX`, off a card drawn at `READ_WIDTH` by `READ_HEIGHT`. */
export type ReadPixels = ArrayLike<number>;

/** What of a canvas's context the reading needs, the page's or a worker's. */
type Reader = Pick<CanvasRenderingContext2D, "imageSmoothingQuality" | "clearRect" | "drawImage" | "getImageData"> & {
  readonly canvas: { width: number; height: number };
};

/** `READ_BOX` of a scan of any size, or null when the browser does not let its pixels be read. */
export function readBurstPixels(
  reader: Reader,
  scan: CanvasImageSource & { readonly width: number; readonly height: number },
): ReadPixels | null {
  const { x, y, width, height } = READ_BOX;
  if (reader.canvas.width !== width || reader.canvas.height !== height) Object.assign(reader.canvas, { width, height });
  const across = scan.width / READ_WIDTH;
  const down = scan.height / READ_HEIGHT;
  reader.imageSmoothingQuality = "high";
  reader.clearRect(0, 0, width, height);
  try {
    reader.drawImage(scan, x * across, y * down, width * across, height * down, 0, 0, width, height);
    return reader.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }
}

/** How far from the usual place a burst is looked for, in read pixels. */
const REACH = 12;
/**
 * This much of the outline found is a printed burst. `scripts/printed-bursts-check.mjs` measures it on every scan: how
 * many printed ones are missed, and how close the art of cards that print none comes to it.
 */
export const LEAST_FOUND = 0.68;
/** What is enough beside a burst found so, and how far apart the two may be off, in read pixels. */
const LEAST_BESIDE = 0.5;
const SAME_CROP = 3;

interface EdgePoint {
  readonly x: number;
  readonly y: number;
  /** One step out of the shape. */
  readonly outX: number;
  readonly outY: number;
}

/** Points round the outline, evenly enough, with the way out at each. The tips are left out: they are too thin to read. */
const EDGE: readonly EdgePoint[] = (() => {
  const points: EdgePoint[] = [];
  const add = (x: number, y: number, alongX: number, alongY: number): void => {
    const length = Math.hypot(alongX, alongY) || 1;
    // The outline runs clockwise on the screen, so its left hand side is the outside.
    points.push({ x, y, outX: alongY / length, outY: -alongX / length });
  };
  let [fromX, fromY]: readonly [number, number] = BURST_START;
  for (const [ax, ay, bx, by, toX, toY] of BURST_CURVES) {
    for (const t of [0.25, 0.375, 0.5, 0.625, 0.75]) {
      const u = 1 - t;
      const at = (p0: number, p1: number, p2: number, p3: number): number =>
        u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
      const slope = (p0: number, p1: number, p2: number, p3: number): number =>
        3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2);
      add(at(fromX, ax, bx, toX), at(fromY, ay, by, toY), slope(fromX, ax, bx, toX), slope(fromY, ay, by, toY));
    }
    fromX = toX;
    fromY = toY;
  }
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) add(fromX + (BURST_START[0] - fromX) * t, fromY, -1, 0);
  return points;
})();

const clamp = (value: number): number => Math.max(0, Math.min(1, value));

/** How much a colour is the stat's own, 0 to 1. */
function ofStat(stat: BurstStat, r: number, g: number, b: number): number {
  switch (stat) {
    case "THW":
    case "SCH":
      return clamp((b - r - 15) / 45);
    case "ATK":
      return clamp((r - Math.max(g, b) - 40) / 60);
    case "DEF":
      return clamp((g - Math.max(r, b) - 12) / 40);
    case "REC":
      return clamp((Math.min(r, g) - b - 40) / 70);
  }
}

/** Steps from the outline, in its own units: just inside it, and on the white line round it. */
const INSIDE = -10;
const ON_LINE = 2.5;
/** How much whiter than the inside the line has to be to count in full. */
const LINE_CONTRAST = 70;

type Colour = readonly [number, number, number];

/** Reads the picture at a step out from an outline point, for a burst whose box starts at `left`, `top`. */
function sampler(
  pixels: ReadPixels,
  left: number,
  top: number,
  scale: number,
): (point: EdgePoint, step: number) => Colour {
  const channel = (x: number, y: number, offset: number): number => {
    const px = Math.max(0, Math.min(READ_BOX.width - 1, x));
    const py = Math.max(0, Math.min(READ_BOX.height - 1, y));
    return pixels[(py * READ_BOX.width + px) * 4 + offset]!;
  };
  // Between pixels, since the white line is about one of them wide.
  const read = (x: number, y: number, offset: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    return (
      (channel(x0, y0, offset) * (1 - fx) + channel(x0 + 1, y0, offset) * fx) * (1 - fy) +
      (channel(x0, y0 + 1, offset) * (1 - fx) + channel(x0 + 1, y0 + 1, offset) * fx) * fy
    );
  };
  return ({ x, y, outX, outY }, step) => {
    const px = left + (x + outX * step - BURST_BOX.x) * scale - READ_BOX.x;
    const py = top + (y + outY * step - BURST_BOX.y) * scale - READ_BOX.y;
    return [read(px, py, 0), read(px, py, 1), read(px, py, 2)];
  };
}

function outlineFound(pixels: ReadPixels, stat: BurstStat, left: number, top: number, scale: number): number {
  const at = sampler(pixels, left, top, scale);
  let found = 0;
  for (const point of EDGE) {
    const inside = at(point, INSIDE);
    // White stands out by its weakest channel, whatever the burst's own colour.
    found += ofStat(stat, ...inside) + clamp((Math.min(...at(point, ON_LINE)) - Math.min(...inside)) / LINE_CONTRAST);
  }
  return found / (EDGE.length * 2);
}

/** The colour just inside the outline of the two sets of inlays, measured on them: the scans' tones, the rebuilt cards'. */
const TONES: Readonly<Record<BurstStat, { readonly scan: Colour; readonly bright: Colour }>> = {
  THW: { scan: [39, 104, 151], bright: [18, 140, 192] },
  SCH: { scan: [39, 104, 151], bright: [18, 140, 192] },
  ATK: { scan: [160, 28, 46], bright: [205, 40, 40] },
  DEF: { scan: [86, 146, 66], bright: [100, 173, 62] },
  REC: { scan: [206, 188, 25], bright: [229, 213, 0] },
};

function isBright(pixels: ReadPixels, stat: BurstStat, left: number, top: number, scale: number): boolean {
  const at = sampler(pixels, left, top, scale);
  const mean = [0, 0, 0];
  for (const point of EDGE) at(point, INSIDE).forEach((value, index) => (mean[index]! += value / EDGE.length));
  const away = (tone: Colour): number => tone.reduce((sum, value, index) => sum + (value - mean[index]!) ** 2, 0);
  return away(TONES[stat].bright) < away(TONES[stat].scan);
}

interface Match {
  readonly dx: number;
  readonly dy: number;
  readonly found: number;
}

/** Where near the usual place the most of the outline is found. */
function bestMatch(pixels: ReadPixels, stat: BurstStat, left: number, top: number, scale: number): Match {
  let best: Match = { dx: 0, dy: 0, found: -1 };
  const look = (dx: number, dy: number): void => {
    const found = outlineFound(pixels, stat, left + dx, top + dy, scale);
    if (found > best.found) best = { dx, dy, found };
  };
  for (let dy = -REACH; dy <= REACH; dy += 2) for (let dx = -REACH; dx <= REACH; dx += 2) look(dx, dy);
  for (const step of [1, 0.5]) {
    const { dx, dy } = best;
    for (const y of [-step, 0, step]) for (const x of [-step, 0, step]) look(dx + x, dy + y);
  }
  return best;
}

const lookAt = (pixels: ReadPixels, kind: StatCardKind) =>
  burstStatsOf(kind).map((stat) => {
    const usual = USUAL[kind][stat]!;
    const width = usual.width * READ_WIDTH;
    const scale = width / BURST_BOX.width;
    const left = usual.x * READ_WIDTH - width / 2;
    const top = usual.top * READ_HEIGHT;
    return { stat, usual, left, top, scale, match: bestMatch(pixels, stat, left, top, scale) };
  });

/** How much of an outline the likeliest burst of this kind has, for measuring `LEAST_FOUND`. */
export const surestMatch = (pixels: ReadPixels, kind: StatCardKind): number =>
  Math.max(...lookAt(pixels, kind).map(({ match }) => match.found));

/**
 * Where a card of this kind prints each of its stats' bursts; null for one it does not print near the usual place. One
 * burst found clearly says how the scan is cropped, so a paler one is believed when it is off by the same.
 */
export function findPrintedBursts(
  pixels: ReadPixels,
  kind: StatCardKind,
): Partial<Record<BurstStat, PrintedBurst | null>> {
  const looked = lookAt(pixels, kind);
  const surest = looked.reduce((a, b) => (b.match.found > a.match.found ? b : a)).match;
  const isPrinted = ({ dx, dy, found }: Match): boolean =>
    found >= LEAST_FOUND ||
    (surest.found >= LEAST_FOUND &&
      found >= LEAST_BESIDE &&
      Math.max(Math.abs(dx - surest.dx), Math.abs(dy - surest.dy)) <= SAME_CROP);
  return Object.fromEntries(
    looked.map(({ stat, usual, left, top, scale, match }) => [
      stat,
      isPrinted(match)
        ? {
            x: usual.x + match.dx / READ_WIDTH,
            top: usual.top + match.dy / READ_HEIGHT,
            width: usual.width,
            bright: isBright(pixels, stat, left + match.dx, top + match.dy, scale),
          }
        : null,
    ]),
  );
}
