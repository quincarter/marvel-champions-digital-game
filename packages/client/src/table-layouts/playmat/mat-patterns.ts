/**
 * The comic printing on a mat: halftone dots and a motif of thin ink lines. Painted on a 2D canvas, the same code in
 * the worker and on the page. Sizes are in table units; the caller's context carries the pixel scale.
 */

export type MatMotif = "web" | "cracks" | "hatch" | "hex" | "pages" | "none";

/** The part of a 2D context the patterns draw with, so they run on a canvas of either kind. */
export type PatternContext = Pick<
  CanvasRenderingContext2D,
  "beginPath" | "moveTo" | "lineTo" | "quadraticCurveTo" | "arc" | "fill" | "stroke"
> & { fillStyle: unknown; strokeStyle: unknown; lineWidth: number };

/** A small seeded generator, so one character's mat is the same every time it is printed. */
export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

/** Halftone dots, biggest at the left edge and gone a third of the way across. */
export function paintDots(context: PatternContext, width: number, height: number, ink: string): void {
  const step = 9;
  const reach = width * 0.36;
  context.fillStyle = ink;
  context.beginPath();
  for (let row = 0; row * step < height + step; row++) {
    for (let x = (row % 2) * (step / 2) + 3; x < reach; x += step) {
      const radius = 2.6 * (1 - x / reach);
      if (radius < 0.45) continue;
      const y = row * step + 3;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  context.fill();
}

export function paintMotif(
  context: PatternContext,
  motif: MatMotif,
  width: number,
  height: number,
  ink: string,
  seed: string,
): void {
  context.strokeStyle = ink;
  if (motif === "web") paintWeb(context, width, height);
  else if (motif === "cracks") paintCracks(context, width, height, seededRandom(seed));
  else if (motif === "hatch") paintHatch(context, width, height);
  else if (motif === "hex") paintHex(context, width, height);
  else if (motif === "pages") paintPages(context, width, height);
}

/** One web hung in the top right corner, big enough to reach across the whole mat. */
function paintWeb(context: PatternContext, width: number, height: number): void {
  const cx = width * 0.87;
  const cy = height * 0.12;
  const spokes = 18;
  const reach = Math.hypot(cx, height);
  const angle = (i: number): number => (i / spokes) * Math.PI * 2 + 0.09;
  context.lineWidth = 1;
  context.beginPath();
  for (let i = 0; i < spokes; i++) {
    context.moveTo(cx, cy);
    context.lineTo(cx + Math.cos(angle(i)) * reach, cy + Math.sin(angle(i)) * reach);
  }
  // The threads sag between the spokes, further apart the further out.
  for (let radius = height * 0.05; radius < reach; radius = radius * 1.28 + height * 0.025) {
    for (let i = 0; i < spokes; i++) {
      const from = angle(i);
      const to = angle(i + 1);
      const middle = (from + to) / 2;
      context.moveTo(cx + Math.cos(from) * radius, cy + Math.sin(from) * radius);
      context.quadraticCurveTo(
        cx + Math.cos(middle) * radius * 0.84,
        cy + Math.sin(middle) * radius * 0.84,
        cx + Math.cos(to) * radius,
        cy + Math.sin(to) * radius,
      );
    }
  }
  context.stroke();
}

/** A pane struck once: jagged cracks running out of one point, forking as they go. */
function paintCracks(context: PatternContext, width: number, height: number, random: () => number): void {
  const cx = width * (0.62 + random() * 0.12);
  const cy = height * (0.3 + random() * 0.25);
  const run = (x: number, y: number, heading: number, length: number, weight: number): void => {
    let px = x;
    let py = y;
    context.lineWidth = weight;
    context.beginPath();
    context.moveTo(px, py);
    const forks: [number, number, number][] = [];
    for (let done = 0; done < length;) {
      const step = height * (0.1 + random() * 0.14);
      const turn = heading + (random() - 0.5) * 0.9;
      px += Math.cos(turn) * step;
      py += Math.sin(turn) * step;
      done += step;
      context.lineTo(px, py);
      if (weight > 1 && random() < 0.34) forks.push([px, py, turn + (random() < 0.5 ? -0.8 : 0.8)]);
      if (px < 0 || px > width || py < 0 || py > height) break;
    }
    context.stroke();
    for (const [fx, fy, way] of forks) run(fx, fy, way, length * 0.4, weight * 0.5);
  };
  const arms = 9;
  for (let i = 0; i < arms; i++) {
    const heading = ((i + random() * 0.6) / arms) * Math.PI * 2;
    run(cx, cy, heading, height * (0.9 + random() * 1.1), 2.2);
  }
}

/** Plates of armour: a honeycomb over the right half. */
function paintHex(context: PatternContext, width: number, height: number): void {
  const radius = 20;
  const across = radius * Math.sqrt(3);
  context.lineWidth = 1.2;
  context.beginPath();
  for (let row = 0; row * radius * 1.5 < height + radius; row++) {
    for (let x = width * 0.5 + (row % 2) * (across / 2); x < width + across; x += across) {
      for (let corner = 0; corner <= 6; corner++) {
        const angle = (corner / 6) * Math.PI * 2 - Math.PI / 2;
        const px = x + Math.cos(angle) * radius;
        const py = row * radius * 1.5 + Math.sin(angle) * radius;
        if (corner === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
    }
  }
  context.stroke();
}

/** A comic page's panels: gutters ruled across the right of the mat. */
function paintPages(context: PatternContext, width: number, height: number): void {
  const left = width * 0.48;
  const span = width - left;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(left + height * 0.12, 0);
  context.lineTo(left, height);
  context.moveTo(left + height * 0.07, height * 0.42);
  context.lineTo(width, height * 0.36);
  context.moveTo(left + span * 0.55, height * 0.39);
  context.lineTo(left + span * 0.5, height);
  context.moveTo(left + span * 0.68, 0);
  context.lineTo(left + span * 0.65, height * 0.38);
  context.stroke();
}

/** Slanted speed lines, thickest to the right. */
function paintHatch(context: PatternContext, width: number, height: number): void {
  const step = 17;
  const from = width * 0.45;
  for (let x = from; x < width + height; x += step) {
    context.lineWidth = 0.3 + 1.6 * Math.min(1, (x - from) / (width - from));
    context.beginPath();
    context.moveTo(x, -2);
    context.lineTo(x - height * 0.6, height + 2);
    context.stroke();
  }
}
