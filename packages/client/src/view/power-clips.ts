/**
 * Which clip a power is, and how it lies between the card that used it and what it hits. A clip is a sheet of
 * ready-made transparent frames (`art/powers/`), so playing one costs the table a textured sprite however rich the
 * picture is. `scenes/board/loose/power.ts` plays them; what one does its own way is said in `CLIPS`.
 * `scripts/powers/render.mjs` reads this file with Node, so it imports nothing but types.
 */
import type { Rect } from "./layout.js";
import type { MotionRole } from "./loose-motion.js";

/** Every sheet is laid out the same way, so a clip needs no data of its own beside its picture. */
export const SHEET = { frameWidth: 660, frameHeight: 438, columns: 6 } as const;
/** The marks are soft enough to be kept at half the size. */
export const MARKS_SHARE = 0.5;
/** How long before the hit the first frame is. */
export const POWER_LEAD_MS = 560;
/** How many a sheet holds, whatever the clip's pace. */
export const FRAMES = 54;
/** How long most are seen after the hit. */
const USUAL_AFTER_MS = 1100;
/** How many frames a second a clip has until each moment, in ms from the hit; it is over at the last. */
type Pace = readonly { readonly until: number; readonly fps: number }[];
/** Most of them are around the strike, where things move fast. */
const PACE: Pace = [
  { until: -200, fps: 30 },
  { until: 260, fps: 60 },
  { until: USUAL_AFTER_MS, fps: 17 },
];
/** For one still on the move long after the hit, where two frames far apart would blend into two ghosts. */
const BUSY: Pace = [
  { until: -250, fps: 16 },
  { until: 60, fps: 50 },
  { until: 690, fps: 40 },
  { until: USUAL_AFTER_MS, fps: 15 },
];
/** The same for one whose way there is long too. */
const STEADY: Pace = [
  { until: -200, fps: 28 },
  { until: 690, fps: 44 },
  { until: USUAL_AFTER_MS, fps: 12 },
];
/** The way there of one who first shows as they leap (`leap` in `scripts/powers/blades.js`). */
const LEAP = [-440, -100] as const;
/** In a frame's own pixels: the middle of what is hit, how tall that is, and where the figure stands. */
export const HIT = { x: 456.6, y: 130.8, height: 174 } as const;
const FIGURE = { x: 120, y: 250 } as const;

export interface Point {
  readonly x: number;
  readonly y: number;
}

interface ClipSpec {
  /** It leaves marks on what it hits: a sheet of their own, `<name>-marks`. */
  readonly marks?: true;
  /**
   * Its marks are the shape of a card: they are left only on one (`marksFit` in `loose/power.ts`), at just its size,
   * however large. The figure has hold of that card, so it lies upright beside it, as one who `draws` does.
   */
  readonly onCard?: true;
  /**
   * Its marks go round what it hits and hold the blow itself, so it is not played without them. They are just the size
   * of that, however large: all but a side of the table.
   */
  readonly around?: true;
  /** It has weather over what it hits: a sheet of its own, `<name>-sky`. */
  readonly sky?: true;
  /** It comes down from above, so it is never turned, and just the size of its marks: what it cracks is under it. */
  readonly upright?: true;
  /**
   * It draws its marks by hand, so it lies just as they do: upright and at their size, or the pen would miss them. It
   * stands on the other side of what it hits when its own has no room, and both are smaller when neither has. A card it
   * defeats stays on the table until the drawing has been read.
   */
  readonly draws?: true;
  /** Its figure rises from the card and stays there, and its sky does the striking. */
  readonly stays?: true;
  /** Where the figure stands in the frame, if not where most do. */
  readonly stands?: Point;
  /** From when to when the figure is on its way from the card to there, in ms from the hit. */
  readonly dash?: readonly [number, number];
  /** When its marks can first be seen, if it touches the card before the blow, in ms from the hit. */
  readonly marksFrom?: number;
  /** One with more to see after the blow than most takes longer over it, with the same number of frames. */
  readonly pace?: Pace;
  /**
   * Its marks are where the figure touched the card, so they are turned as that is, at the card's size or its own, and
   * end at the card's edges (`playPower`). One that cracks the table too leaves them upright, round the card.
   */
  readonly prints?: "card" | "figure";
}

/** Every power there is, by the name of its sheet in `art/powers/`. */
const SPECS = {
  "ant-man": { marks: true, prints: "card" },
  "black-panther": { marks: true, prints: "figure", pace: BUSY, dash: LEAP },
  "black-widow": { marks: true, prints: "figure", pace: BUSY, dash: LEAP },
  "captain-america": {
    marks: true,
    prints: "figure",
    // He is out of his card at once, waits, and throws.
    pace: [
      { until: -340, fps: 46 },
      { until: -240, fps: 12 },
      { until: 60, fps: 50 },
      { until: 690, fps: 35 },
      { until: USUAL_AFTER_MS, fps: 13 },
    ],
  },
  "captain-marvel": { marks: true },
  // The plates close over his card before anything leaves it.
  colossus: { marks: true, dash: [-290, -40] },
  cyclops: { marks: true },
  // The club leaves his hand then, and what it bounces off holds still.
  daredevil: {
    marks: true,
    prints: "figure",
    dash: [-POWER_LEAD_MS, -430],
    // It spins through the air from there until he has it back.
    pace: [
      { until: -440, fps: 24 },
      { until: 345, fps: 51 },
      { until: USUAL_AFTER_MS, fps: 13 },
    ],
  },
  // He takes his time over a drawing, which then stays up long enough to be read.
  deadpool: {
    marks: true,
    draws: true,
    pace: [
      { until: -200, fps: 25 },
      { until: 380, fps: 36 },
      { until: 1690, fps: 17 },
      // One finished picture for the rest of it.
      { until: 2250, fps: 3 },
    ],
  },
  drax: { marks: true, upright: true, stands: { x: 250, y: 175 }, dash: LEAP },
  drs: {},
  echo: { marks: true },
  elektra: { marks: true, prints: "figure", pace: STEADY },
  gambit: { marks: true },
  gamora: { marks: true, prints: "figure" },
  groot: {},
  hawkeye: {},
  hercules: { marks: true },
  hulk: { marks: true },
  hulkling: { marks: true },
  "iron-fist": { marks: true },
  "iron-man": { marks: true },
  // She has hold of the card from here on.
  "jessica-jones": { marks: true, onCard: true, dash: [-POWER_LEAD_MS, -340], marksFrom: -310 },
  "luke-cage": { marks: true },
  // Her portal opens under the card before her sword comes up through it.
  magik: { marks: true, around: true, marksFrom: -250 },
  magneto: {},
  msm: {},
  nebula: { marks: true, prints: "figure", pace: BUSY, dash: LEAP },
  "nick-fury": { marks: true },
  phoenix: { marks: true },
  psylocke: { dash: [-400, -100] },
  rogue: { marks: true },
  "she-hulk": { marks: true },
  // Her third shot lands 220 ms after the first, and its ring takes as long again.
  shuri: { marks: true, prints: "figure", pace: STEADY },
  spectrum: { marks: true },
  "spider-ham": {},
  "spider-man": { marks: true },
  "spider-man-kick": {},
  storm: { marks: true, sky: true, upright: true, stays: true },
  // His hammer is raised over his card, and only then crosses the table.
  thor: { marks: true, upright: true, stands: { x: 207, y: 185 }, dash: [-260, -40] },
  tigra: { marks: true, prints: "figure", pace: BUSY, dash: LEAP },
  valkyrie: { marks: true, prints: "figure", pace: STEADY },
  venom: {},
  // Her first sting lands well before the hit.
  wasp: { marks: true, prints: "figure", dash: [-POWER_LEAD_MS, -300], marksFrom: -300 },
  vision: { marks: true },
  "winter-soldier": { marks: true },
  wolverine: { marks: true, prints: "figure" },
  "x-23": { marks: true, prints: "figure", pace: BUSY, dash: LEAP },
} satisfies Record<string, ClipSpec>;
export type PowerClip = keyof typeof SPECS;
export const CLIPS: Readonly<Record<PowerClip, ClipSpec>> = SPECS;

const paceOf = (clip: PowerClip): Pace => CLIPS[clip].pace ?? PACE;
/** When a clip is over, in ms from the hit. */
export const powerAfterMs = (clip: PowerClip): number => paceOf(clip).at(-1)!.until;

/** How much longer than most a clip takes, which its motion may take longer too. */
export const powerExtraMs = (clip: PowerClip): number => Math.max(0, powerAfterMs(clip) - USUAL_AFTER_MS);

/** Until when a card it defeats stays on the table, in ms from the hit: 0 where nothing is drawn on it. */
export const powerHoldsMs = (clip: PowerClip): number => (CLIPS[clip].draws ? powerAfterMs(clip) : 0);

const timesOf = new Map<Pace, readonly number[]>();
/** When each frame of a clip is, in ms from the hit. */
export function frameTimes(clip: PowerClip): readonly number[] {
  const pace = paceOf(clip);
  const made = timesOf.get(pace);
  if (made) return made;
  const times: number[] = [];
  for (const { until, fps } of pace)
    for (let t = (times.at(-1) ?? -POWER_LEAD_MS - 1000 / fps) + 1000 / fps; t < until; t += 1000 / fps) times.push(t);
  timesOf.set(pace, times);
  return times;
}

export interface ClipSheet {
  /** Its file in `art/powers/`. */
  readonly name: string;
  readonly layer: "over" | "sky" | "marks";
  /** Its size, of the full one. */
  readonly share: number;
  /** The clip plays without the others: a blow is a blow without its dent, but not a drawing without its lines. */
  readonly needed: boolean;
}

/** The sheets a clip is drawn from. */
export function sheetsOf(clip: PowerClip): readonly ClipSheet[] {
  const { sky, marks, draws = false, around = false } = CLIPS[clip];
  return [
    { name: clip, layer: "over", share: 1, needed: true },
    ...(sky ? [{ name: `${clip}-sky`, layer: "sky", share: 1, needed: true } as const] : []),
    ...(marks ? [{ name: `${clip}-marks`, layer: "marks", share: MARKS_SHARE, needed: draws || around } as const] : []),
  ];
}

interface Character {
  readonly identity: string;
  readonly clip: PowerClip;
  /** Allies with the same powers: the same person, or for Venom the same symbiote. */
  readonly allies?: readonly string[];
  /** Their own cards that look like something else. */
  readonly cards?: Readonly<Record<string, PowerClip>>;
}

/** By printed card id. */
export const CHARACTERS: readonly Character[] = [
  // Spider-Man (Peter Parker); Swinging Web Kick
  {
    identity: "01001a",
    clip: "spider-man",
    allies: ["04045", "27049", "52022"],
    cards: { "01005": "spider-man-kick" },
  },
  // Captain Marvel
  { identity: "01010a", clip: "captain-marvel", allies: ["04032", "23013", "61015"] },
  // She-Hulk
  { identity: "01019a", clip: "she-hulk", allies: ["10013", "62021"] },
  // Iron Man
  { identity: "01029a", clip: "iron-man", allies: ["09039", "23002"] },
  // Black Panther (T'Challa)
  { identity: "01040a", clip: "black-panther", allies: ["23012", "51002"] },
  // Captain America (Steve Rogers)
  { identity: "03001a", clip: "captain-america", allies: ["21011", "54012"] },
  // Hawkeye (Clint Barton)
  { identity: "04001a", clip: "hawkeye", allies: ["01066", "03012", "58013"] },
  // Ms. Marvel
  { identity: "05001a", clip: "msm", allies: ["28002"] },
  // Thor (Odinson)
  { identity: "06001a", clip: "thor", allies: ["25013", "59020"] },
  // Black Widow
  { identity: "08001a", clip: "black-widow", allies: ["01075", "54003"] },
  // Doctor Strange
  { identity: "09001a", clip: "drs" },
  // Hulk
  { identity: "10001a", clip: "hulk", allies: ["01050", "62020"] },
  // Ant-Man (Scott Lang)
  { identity: "12001a", clip: "ant-man", allies: ["13002"] },
  // Wasp (Nadia Van Dyne)
  { identity: "13001a", clip: "wasp", allies: ["12002", "29034"] },
  // Groot
  { identity: "16001a", clip: "groot", allies: ["16047"] },
  // Gamora
  { identity: "18001a", clip: "gamora", allies: ["19020", "22002"] },
  // Drax
  { identity: "19001a", clip: "drax", allies: ["18019"] },
  // Venom
  { identity: "20001a", clip: "venom", allies: ["22013", "27190"] },
  // Spectrum
  { identity: "21001a", clip: "spectrum", allies: ["53018"] },
  // Nebula
  { identity: "22001a", clip: "nebula", allies: ["18002"] },
  // Valkyrie
  { identity: "25001a", clip: "valkyrie", allies: ["06012", "62014"] },
  // Spider-Ham
  { identity: "30001a", clip: "spider-ham", allies: ["31021"] },
  // Colossus
  { identity: "32001a", clip: "colossus", allies: ["32048", "35021", "45031"] },
  // Cyclops
  { identity: "33001a", clip: "cyclops", allies: ["34003", "49015"] },
  // Phoenix
  { identity: "34001a", clip: "phoenix", allies: ["33002", "49014"] },
  // Wolverine
  { identity: "35001a", clip: "wolverine", allies: ["32041", "47002"] },
  // Storm
  { identity: "36001a", clip: "storm", allies: ["34021"] },
  // Gambit
  { identity: "37001a", clip: "gambit", allies: ["38003", "48021"] },
  // Rogue
  { identity: "38001a", clip: "rogue", allies: ["37002", "48012"] },
  // Psylocke
  { identity: "41001a", clip: "psylocke", allies: ["35013", "42002"] },
  // Vision
  { identity: "26001a", clip: "vision", allies: ["01068"] },
  // X-23
  { identity: "43001a", clip: "x-23", allies: ["45012"] },
  // Deadpool
  { identity: "44001a", clip: "deadpool", allies: ["40024"] },
  // Magik
  { identity: "45030a", clip: "magik", allies: ["32042"] },
  // Magneto
  { identity: "49001a", clip: "magneto", allies: ["32172b"] },
  // Nick Fury
  { identity: "50034a", clip: "nick-fury", allies: ["01084", "08019", "50002"] },
  // Black Panther (Shuri)
  { identity: "51001a", clip: "shuri", allies: ["01041"] },
  // Winter Soldier
  { identity: "54001a", clip: "winter-soldier", allies: ["08002", "53035"] },
  // Tigra
  { identity: "56001a", clip: "tigra", allies: ["01051"] },
  // Hulkling
  { identity: "56029a", clip: "hulkling" },
  // Hercules
  { identity: "59001a", clip: "hercules", allies: ["06011"] },
  // Daredevil (Matt Murdock)
  { identity: "60001a", clip: "daredevil", allies: ["01058", "31014", "60039", "63005"] },
  // Echo
  { identity: "60037a", clip: "echo", allies: ["61038"] },
  // Jessica Jones
  { identity: "61001a", clip: "jessica-jones", allies: ["01059", "62002"] },
  // Luke Cage
  { identity: "62001a", clip: "luke-cage", allies: ["01076", "61003", "64022"] },
  // Elektra
  { identity: "63001a", clip: "elektra", allies: ["04100", "60007"] },
  // Iron Fist (Danny Rand)
  { identity: "64001a", clip: "iron-fist", allies: ["09014", "62012"] },
];

const HEROES = new Map(CHARACTERS.map((character) => [character.identity, character]));
const ALLIES = new Map(CHARACTERS.flatMap(({ allies = [], clip }) => allies.map((id) => [id, clip] as const)));

const OF_ONE_CARD = new Map(CHARACTERS.flatMap(({ cards }) => Object.entries(cards ?? {})));

/** The card a power comes from. */
export interface PowerSource {
  readonly role: MotionRole;
  readonly cardId: string | null;
  /** The identity of whoever controls it. */
  readonly identityId: string | null;
  /** It is one of that identity's own cards. */
  readonly signature: boolean;
}

/** The clip of the damage `source` deals; null for none, and the card then has only its lunge or flight. */
export function powerClip({ role, cardId, identityId, signature }: PowerSource): PowerClip | null {
  if (cardId === null) return null;
  if (role === "ally") return ALLIES.get(cardId) ?? null;
  const hero = identityId === null ? undefined : HEROES.get(identityId);
  // An event is the character's own doing; an upgrade or support anyone can have need not be.
  const theirs = role === "hero" || role === "event" || ((role === "upgrade" || role === "support") && signature);
  return hero && theirs ? (hero.cards?.[cardId] ?? hero.clip) : null;
}

/** The hero's usual clip, to play instead of one a card of theirs has of its own. */
export const usualClip = (clip: PowerClip): PowerClip =>
  CHARACTERS.find(({ cards }) => Object.values(cards ?? {}).includes(clip))?.clip ?? clip;

/** Whether a card has a power of its own, unlike its hero's usual one. */
export const hasOwnClip = (cardId: string): boolean => OF_ONE_CARD.has(cardId);

/**
 * Every clip these identities, allies and cards in hand may need, in their order, then those of single cards that are
 * not among them.
 */
export function clipsOf(cardIds: readonly string[]): readonly PowerClip[] {
  const usual = cardIds.flatMap((id) => HEROES.get(id)?.clip ?? ALLIES.get(id) ?? OF_ONE_CARD.get(id) ?? []);
  const ofOneCard = cardIds.flatMap((id) => Object.values(HEROES.get(id)?.cards ?? {}));
  return [...new Set([...usual, ...ofOneCard])];
}

/**
 * Where in its clip a power is, in ms from the hit. One that has less than the clip's own lead before it strikes, as
 * after a drop on its target, goes through that part faster, so it still comes out of its card.
 */
export function clipTime(act: { readonly start: number; readonly hit: number }, now: number): number {
  const t = now - act.hit;
  return t < 0 ? (t * POWER_LEAD_MS) / (act.hit - act.start) : t;
}

/**
 * What shows `t` ms from the hit: two frames next to each other and how far it is from the first to the second, so the
 * clip moves as often as the screen draws, 180 times a second where it can. Null outside the clip.
 */
export function framesAt(
  clip: PowerClip,
  t: number,
): { readonly frame: number; readonly next: number; readonly mix: number } | null {
  if (t < -POWER_LEAD_MS || t > powerAfterMs(clip)) return null;
  const times = frameTimes(clip);
  const after = times.findIndex((at) => at > t);
  const frame = (after < 0 ? times.length : after) - 1;
  const next = Math.min(frame + 1, times.length - 1);
  const gap = times[next]! - times[frame]!;
  return { frame, next, mix: gap > 0 ? (t - times[frame]!) / gap : 0 };
}

export interface ClipPlace {
  /** Where the frame's hit point goes. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** In radians, clockwise. */
  readonly rotation: number;
  /** Mirrored, when the power comes from the right of what it hits. */
  readonly flip: boolean;
}

const MOST_TURN = Math.PI / 3;
const MOST_HIT = 0.36;
const REACH = Math.hypot(HIT.x - FIGURE.x, HIT.y - FIGURE.y);
/**
 * How far to the side of the hit one who stands beside it reaches, in a frame's own pixels: their body, and Deadpool's
 * sword, whose room is left for anyone. With room for neither, they are made smaller only until the body fits: a blade
 * may run off a phone, and what they draw stays as large as it can.
 */
const BODY_BESIDE = 240;
const SWORD_BESIDE = 302;
const DRAWN_TURN = Math.atan2(HIT.y - FIGURE.y, HIT.x - FIGURE.x);
const clamp = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));

interface Size {
  readonly width: number;
  readonly height: number;
}

/** A villain can fill a side of the table: what hits them is still the size it would be for a card. */
const fullScale = (target: Rect, table: Size): number => Math.min(target.height, table.height * MOST_HIT) / HIT.height;

/**
 * Lays a clip so its figure stands at the card it comes from and it lands on the middle of what it hits. It is turned
 * and sized for that only as far as it still looks right, and what it hits wins: across a wide table the figure stands
 * short of its card, `dash` being the way back to it. A `sky` lies upright over the target.
 */
export function placeClip(
  clip: PowerClip,
  from: Point,
  target: Rect,
  table: Size,
): { readonly power: ClipPlace; readonly sky: ClipPlace; readonly dash: Point } {
  const { upright, stays, draws, onCard, stands: { x: across, y: up } = FIGURE } = CLIPS[clip];
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const full = fullScale(target, table);
  const right = from.x > x;
  const room = (right ? table.width - x : x) >= SWORD_BESIDE * full;
  const beside = draws || onCard;
  const flip = beside && !room ? x < table.width / 2 : right;
  const at = { x, y, flip };
  const sky = { ...at, scale: full * 1.5, rotation: 0 };
  if (stays) {
    const mirror = flip ? -1 : 1;
    const risen = { x: from.x + (HIT.x - across) * full * mirror, y: from.y + (HIT.y - up) * full };
    return { power: { ...risen, flip, scale: full, rotation: 0 }, sky, dash: { x: 0, y: 0 } };
  }
  const scale = beside
    ? Math.min(full, Math.max(x, table.width - x) / BODY_BESIDE)
    : upright
      ? full
      : clamp(Math.hypot(x - from.x, y - from.y) / REACH, full * 0.7, full * 1.5);
  const turn =
    upright || beside ? 0 : clamp(Math.atan2(y - from.y, Math.abs(x - from.x)) - DRAWN_TURN, -MOST_TURN, MOST_TURN);
  const far = Math.hypot(HIT.x - across, HIT.y - up) * scale;
  const way = Math.atan2(HIT.y - up, HIT.x - across) + turn;
  const stands = { x: x - Math.cos(way) * far * (flip ? -1 : 1), y: y - Math.sin(way) * far };
  return {
    power: { ...at, scale, rotation: flip ? 0 - turn : turn },
    sky,
    dash: { x: from.x - stands.x, y: from.y - stands.y },
  };
}

/**
 * Lays what a clip leaves on `target`, one of those it hit: upright, or as the figure that printed it. A `side` of the
 * table is no card, and too large to go round.
 */
export function placeMarks(clip: PowerClip, from: Point, target: Rect, table: Size, side = false): ClipPlace {
  const { power } = placeClip(clip, from, target, table);
  const { draws, prints, onCard, around } = CLIPS[clip];
  const whole = onCard || (around && !side);
  return {
    x: target.x + target.width / 2,
    y: target.y + target.height / 2,
    flip: power.flip,
    scale: draws || prints === "figure" ? power.scale : whole ? target.height / HIT.height : fullScale(target, table),
    rotation: prints ? power.rotation : 0,
  };
}

/** How much of its `dash` the figure still has to go, `t` ms from the hit: it is in place before it strikes. */
export function dashLeft(clip: PowerClip, t: number): number {
  const [from, to] = CLIPS[clip].dash ?? [-POWER_LEAD_MS, -160];
  return (1 - clamp((t - from) / (to - from), 0, 1)) ** 2;
}
