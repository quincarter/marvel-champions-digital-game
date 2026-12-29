/**
 * The words on a bare identity card, as pure geometry: which plate goes first, where each lies clear of the portrait's
 * face, the first player token, the facedown pile, the HP plate, the stat badges and attachment pictures, and what folds
 * into "+N" when they do not all fit. `scenes/board/loose/identity.ts` draws what this decides.
 */
import { footStripLayout, oneRowWidth } from "./foot-strip-layout.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { panelRings } from "./team-up-layout.js";

/** The lowest card a strip under it may leave. */
const CARD_LEAST = 120;

/**
 * The identity's card in `room`, as large as fits, and under it a changed hand size's strip: `handSize` is its words, or
 * null while the printed size stands. No strip where it would leave the card too small to read: the card says it itself.
 */
export function identityCardIn(
  room: Rect,
  handSize: string | null,
): { readonly card: Rect; readonly handSize: Rect | null } {
  const cardIn = (height: number): Rect => {
    const tall = Math.floor(Math.min(height, room.width / CARD_ASPECT));
    return { x: room.x, y: room.y, width: Math.floor(tall * CARD_ASPECT), height: tall };
  };
  const whole = cardIn(room.height);
  if (handSize === null) return { card: whole, handSize: null };
  // The smaller card is narrower, which may wrap the words once more.
  const stripOn = (card: Rect): number => footStripLayout(handSize, card.width).height;
  const card = cardIn(room.height - stripOn(cardIn(room.height - stripOn(whole) - GAP)) - GAP);
  if (card.height < Math.min(whole.height, CARD_LEAST)) return { card: whole, handSize: null };
  return {
    card,
    handSize: { x: card.x, y: card.y + card.height + GAP, width: card.width, height: stripOn(card) },
  };
}

export interface IdentityPlate {
  readonly words: string;
  /** Said instead where the words have no room. */
  readonly short?: string;
  readonly tone: "note" | "threat" | "ability";
}

export interface IdentityWords {
  readonly defeat: string | null;
  readonly effects: readonly string[];
  readonly teamUp: string | null;
  /** A granted keyword the card's foot had no room for. */
  readonly droppedTag: string | null;
  readonly inactive: string | null;
  /** Null with the Labels on cards setting off. */
  readonly form: string | null;
  readonly exhausted: string | null;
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
    ...plate(words.form).map((form) => ({ ...form, ...aspectsOf(form.words) })),
    ...plate(words.exhausted),
  ];
}

/** The card prints which side is up; its aspects are written nowhere else on it. */
function aspectsOf(form: string): Pick<IdentityPlate, "short"> {
  const aspects = form.split(" · ").slice(1).join(" · ");
  return aspects ? { short: aspects } : {};
}

export interface IdentityLayoutInput {
  readonly card: Rect;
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

export const MORE_SIZE = { width: 36, height: 18 } as const;
const GAP = 2;
/** The foot of a portrait's face, as a share of the card's height: no plate lies over it. */
const FACE_FOOT = 0.4;
/** The foot of the printed "HERO" or "ALTER-EGO", at the right where the picture ends: the first plate's own place. */
const FORM_FOOT = 0.612;
/** How much of the card's width a plate takes where its words have no room on one row. */
const NARROW = 0.62;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The first clear place for a box: up from the foot of the picture to the face, at the right and then at the left, else
 * down over the printed text. Several `sizes` are tried in turn at each. An exhausted card only leans, so nothing moves.
 */
function placeOf(
  { card, hpTop, marksBottom }: IdentityLayoutInput,
  sizes: readonly { readonly width: number; readonly height: number }[],
  taken: readonly Rect[],
): Rect | null {
  const floor = hpTop === null ? card.y + card.height - GAP : hpTop - GAP;
  const pictureFoot = Math.min(floor, Math.round(card.y + card.height * FORM_FOOT));
  const top = Math.max(marksBottom + GAP, Math.ceil(card.y + card.height * FACE_FOOT));
  const clear = (box: Rect): boolean =>
    !taken.some((other) => overlaps({ ...box, y: box.y - GAP, height: box.height + GAP * 2 }, other));
  const across = sizes.flatMap((size) => [
    { ...size, x: card.x + card.width - 4 - size.width },
    { ...size, x: card.x + 4 },
  ]);
  for (const box of across)
    for (let y = pictureFoot - box.height; y >= top; y -= 1) if (clear({ ...box, y })) return { ...box, y };
  for (const box of across)
    for (let y = pictureFoot + GAP; y + box.height <= floor; y += 1) if (clear({ ...box, y })) return { ...box, y };
  return null;
}

/** The first plate's own place at the foot of the picture, which attached pictures are laid clear of. */
export function firstPlateOn(card: Rect, words: string): Rect {
  const { width, height } = sizesOf(words, card)[0]!;
  return {
    x: card.x + card.width - 4 - width,
    y: Math.round(card.y + card.height * FORM_FOOT) - height,
    width,
    height,
  };
}

/** A plate on one row where the card is wide enough for its words, else narrower and wrapped. */
function sizesOf(words: string, card: Rect): readonly { readonly width: number; readonly height: number }[] {
  return [
    Math.min(card.width - 8, oneRowWidth(words)),
    Math.min(oneRowWidth(words), Math.round(card.width * NARROW)),
  ].map((width) => ({ width, height: footStripLayout(words, width).height }));
}

function ringsOf(input: IdentityLayoutInput): IdentityLayout["rings"] {
  const { card, rings, hpTop } = input;
  if (rings.keys.length === 0) return [];
  const flat: Rect = { x: card.x, y: card.y, width: card.width, height: 0 };
  const floor = hpTop ?? card.y + card.height;
  return panelRings(flat, card, rings.keys, rings.diameter).map((slot) => ({
    ...slot,
    cy: Math.min(slot.cy, floor - slot.radius - GAP),
  }));
}

/**
 * Where "+N" goes when nothing under the face has room: the lowest clear spot over the art, else its middle, rather than
 * over a number or a strip at the foot.
 */
function overArt({ card, hpTop }: IdentityLayoutInput, taken: readonly Rect[]): Rect {
  const floor = (hpTop ?? card.y + card.height) - GAP;
  for (let y = floor - MORE_SIZE.height; y >= card.y + GAP; y -= 2)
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
    const said = [plate.words, ...(plate.short ? [plate.short] : [])]
      .map((words) => ({ plate: { ...plate, words }, rect: placeOf(input, sizesOf(words, input.card), taken) }))
      .find((one): one is { plate: IdentityPlate; rect: Rect } => one.rect !== null);
    if (!said) folded.push(plate);
    else {
      placed.push(said);
      taken.push(said.rect);
    }
  }
  if (folded.length === 0) return { plates: placed, more: null, rings };

  const spot = (): Rect | null => placeOf(input, [MORE_SIZE], taken);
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
