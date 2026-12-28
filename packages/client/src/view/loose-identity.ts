/**
 * The words on a bare identity card, as pure geometry: which plate goes first, where each lies clear of the first player
 * token, the facedown pile, the HP plate, the stat badges and attachment pictures, and what folds into "+N" when they do
 * not all fit. `scenes/board/loose/identity.ts` draws what this decides.
 */
import { turnedRect } from "./attachment-thumbs.js";
import { footStripLayout } from "./foot-strip-layout.js";
import type { Rect } from "./layout.js";
import { panelRings } from "./team-up-layout.js";

export interface IdentityPlate {
  readonly words: string;
  readonly tone: "note" | "threat" | "ability";
}

export interface IdentityWords {
  readonly defeat: string | null;
  readonly effects: readonly string[];
  readonly teamUp: string | null;
  /** A granted keyword the card's foot had no room for. */
  readonly droppedTag: string | null;
  readonly inactive: string | null;
  readonly form: string;
  readonly exhausted: string | null;
  readonly handSize: string | null;
}

/** The plates in the order they get room: what is written nowhere else on the table first. */
export function identityPlates(words: IdentityWords): readonly IdentityPlate[] {
  const plate = (text: string | null, tone: IdentityPlate["tone"] = "note"): IdentityPlate[] =>
    text ? [{ words: text, tone }] : [];
  return [
    ...plate(words.defeat, "threat"),
    ...words.effects.flatMap((effect) => plate(effect, "ability")),
    ...plate(words.teamUp),
    ...plate(words.droppedTag),
    ...plate(words.inactive),
    ...plate(words.form),
    ...plate(words.exhausted),
    ...plate(words.handSize),
  ];
}

export interface IdentityLayoutInput {
  readonly card: Rect;
  readonly exhausted: boolean;
  readonly plates: readonly IdentityPlate[];
  /** The first player token's box on the card's top left. */
  readonly token: Rect;
  /** The facedown encounter pile, or null with none. */
  readonly pile: Rect | null;
  /** Stat badges and attachment pictures drawn on an upright card. */
  readonly obstacles: readonly Rect[];
  /** The top of the HP plate on an upright card, or null with none. */
  readonly hpTop: number | null;
  /** The status marks' foot. */
  readonly marksBottom: number;
  readonly rings: { readonly keys: readonly string[]; readonly diameter: number };
}

export interface IdentityLayout {
  readonly plates: readonly { readonly plate: IdentityPlate; readonly rect: Rect }[];
  /** "+N" over the plates with no room, or null when every plate is drawn. */
  readonly more: { readonly rect: Rect; readonly folded: readonly IdentityPlate[] } | null;
  readonly rings: readonly {
    readonly key: string;
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
  }[];
}

/** A column plates stack down, or up from its floor (`up`), so the first lies against what is under it. */
interface Run {
  readonly x: number;
  readonly width: number;
  readonly top: number;
  readonly floor: number;
  readonly up?: true;
}

export const MORE_SIZE = { width: 36, height: 18 } as const;
const GAP = 2;
/** The foot of a card's printed name, as a share of its height: no plate starts above it. */
export const NAME_SHARE = 0.15;
/** A column narrower than this holds no readable word. */
const MIN_RUN = 48;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The first place along `run` a box `width` by `height` (at the run's right) clears everything in `taken`. */
function fit(run: Run, width: number, height: number, taken: readonly Rect[]): Rect | null {
  let y = run.up ? run.floor - GAP - height : run.top;
  while (y >= run.top && y + height <= run.floor) {
    const box: Rect = { x: run.x + run.width - width, y, width, height };
    const hit = taken.filter((other) => overlaps(box, other));
    if (hit.length === 0) return box;
    y = run.up
      ? Math.floor(Math.min(...hit.map((other) => other.y))) - GAP - height
      : Math.ceil(Math.max(...hit.map((other) => other.y + other.height))) + GAP;
  }
  return null;
}

/** Where plates may run: under an upright card's marks, or in the table a turned card leaves above and below it. */
function runsOf({ card, exhausted, token, pile, hpTop, marksBottom }: IdentityLayoutInput): readonly Run[] {
  const right = card.x + card.width;
  const tokenRight = Math.ceil(token.x + token.width) + GAP;
  if (exhausted) {
    const turned = turnedRect(card, card);
    const end = pile && pile.y < turned.y ? pile.x - GAP : right;
    const below = Math.ceil(turned.y + turned.height) + GAP;
    return [
      { x: tokenRight, width: end - tokenRight, top: card.y, floor: turned.y, up: true },
      { x: card.x, width: card.width, top: below, floor: card.y + card.height },
    ];
  }
  const width = Math.round(card.width * 0.62);
  const floor = hpTop === null ? card.y + card.height - GAP : hpTop - GAP;
  const underName = card.y + Math.max(34, Math.ceil(card.height * NAME_SHARE));
  // Down the right side under the status marks, then down the left under the token. The pile is one of the things taken.
  return [
    { x: right - width - 3, width, top: Math.max(marksBottom + GAP, underName), floor },
    { x: card.x + 4, width, top: Math.max(Math.ceil(token.y + token.height) + GAP, underName), floor },
  ];
}

function ringsOf(input: IdentityLayoutInput): IdentityLayout["rings"] {
  const { card, rings, exhausted, hpTop } = input;
  if (rings.keys.length === 0) return [];
  const flat: Rect = { x: card.x, y: card.y, width: card.width, height: 0 };
  const turned = turnedRect(card, card);
  const floor = exhausted ? turned.y + turned.height : (hpTop ?? card.y + card.height);
  return panelRings(flat, card, rings.keys, rings.diameter).map((slot) => ({
    ...slot,
    cy: Math.min(slot.cy, floor - slot.radius - GAP),
  }));
}

/**
 * Where "+N" goes when no column has room: any clear spot above the HP plate and the strips under it, so it lies over art
 * alone. Were there none, it takes the middle of the art rather than a number or a strip at the foot.
 */
function overArt({ card, hpTop }: IdentityLayoutInput, taken: readonly Rect[]): Rect {
  const floor = (hpTop ?? card.y + card.height) - GAP;
  for (let y = card.y + GAP; y + MORE_SIZE.height <= floor; y += 2)
    for (let x = card.x + card.width - MORE_SIZE.width - GAP; x >= card.x; x -= 2) {
      const box: Rect = { x, y, ...MORE_SIZE };
      if (!taken.some((other) => overlaps(box, other))) return box;
    }
  return {
    x: card.x + Math.round((card.width - MORE_SIZE.width) / 2),
    y: Math.round((card.y + floor - MORE_SIZE.height) / 2),
    ...MORE_SIZE,
  };
}

export function looseIdentityLayout(input: IdentityLayoutInput): IdentityLayout {
  const rings = ringsOf(input);
  const runs = runsOf(input).filter((run) => run.width >= MIN_RUN);
  const taken: Rect[] = [
    input.token,
    ...(input.pile ? [input.pile] : []),
    ...input.obstacles,
    ...rings.map(({ cx, cy, radius }) => ({
      x: cx - radius,
      y: cy - radius,
      width: radius * 2,
      height: radius * 2,
    })),
  ];
  const placed: { plate: IdentityPlate; rect: Rect }[] = [];
  const folded: IdentityPlate[] = [];
  for (const plate of input.plates) {
    let rect: Rect | null = null;
    for (const run of runs) {
      rect = fit(run, run.width, footStripLayout(plate.words, run.width).height, taken);
      if (rect) break;
    }
    if (!rect) folded.push(plate);
    else {
      placed.push({ plate, rect });
      taken.push(rect);
    }
  }
  if (folded.length === 0) return { plates: placed, more: null, rings };

  const spot = (): Rect | null => {
    // Either end of a column: the count is small enough to stand beside what fills the other.
    for (const run of runs)
      for (const x of [run.x + run.width - MORE_SIZE.width, run.x]) {
        const rect = fit({ ...run, x, width: MORE_SIZE.width }, MORE_SIZE.width, MORE_SIZE.height, taken);
        if (rect) return rect;
      }
    return null;
  };
  let more = spot();
  // The least important plate drawn gives up its room to the count.
  while (!more && placed.length > 0) {
    const last = placed.pop()!;
    taken.splice(taken.indexOf(last.rect), 1);
    folded.unshift(last.plate);
    more = spot();
  }
  return { plates: placed, more: { rect: more ?? overArt(input, taken), folded }, rings };
}
