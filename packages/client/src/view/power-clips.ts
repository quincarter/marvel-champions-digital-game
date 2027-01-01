/**
 * Which clip a power is, and how it lies between the card that used it and what it hits. A clip is a sheet of
 * ready-made transparent frames (`art/powers/`), so playing one costs the table a textured sprite however rich the
 * picture is. `scenes/board/loose/power.ts` plays them; no character has code of their own.
 */
import type { Rect } from "./layout.js";
import type { MotionRole, MotionTone } from "./loose-motion.js";

/** The name of a sheet in `art/powers/`. What it leaves on the target is a second one, `<name>-marks`, if it has any. */
export type PowerClip = string;

/** Every sheet is laid out the same way, so a clip needs no data of its own beside its picture. */
export const SHEET = { frameWidth: 660, frameHeight: 438, columns: 6, frames: 40, fps: 24 } as const;
/** The marks are soft enough to be kept at half the size. */
export const MARKS_SHARE = 0.5;
/** How long before the hit the first frame is. */
export const POWER_LEAD_MS = 560;
export const POWER_AFTER_MS = (SHEET.frames * 1000) / SHEET.fps - POWER_LEAD_MS;
/** In a frame's own pixels: the middle of what is hit, how tall that is, and where the figure stands. */
const HIT = { x: 456.6, y: 130.8, height: 174 } as const;
const FIGURE = { x: 120, y: 250 } as const;

export interface Point {
  readonly x: number;
  readonly y: number;
}

interface Character {
  readonly identity: string;
  readonly clip: PowerClip;
  /** The same person as an ally. */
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
  // Hawkeye (Clint Barton)
  { identity: "04001a", clip: "hawkeye", allies: ["01066", "03012", "58013"] },
  // Ms. Marvel
  { identity: "05001a", clip: "msm", allies: ["28002"] },
  // Thor (Odinson)
  { identity: "06001a", clip: "thor", allies: ["25013", "59020"] },
  // Doctor Strange
  { identity: "09001a", clip: "drs" },
  // Groot
  { identity: "16001a", clip: "groot", allies: ["16047"] },
  // Gamora
  { identity: "18001a", clip: "gamora", allies: ["19020", "22002"] },
  // Venom
  { identity: "20001a", clip: "venom", allies: ["22013", "27190"] },
  // Spectrum
  { identity: "21001a", clip: "spectrum", allies: ["53018"] },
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
  // Magneto
  { identity: "49001a", clip: "magneto", allies: ["32172b"] },
  // Nick Fury
  { identity: "50034a", clip: "nick-fury", allies: ["01084", "08019", "50002"] },
];

/** These come down from the sky over the whole table, so they are never turned. */
const FROM_ABOVE: ReadonlySet<PowerClip> = new Set(["storm", "thor"]);

const HEROES = new Map(CHARACTERS.map((character) => [character.identity, character]));
const ALLIES = new Map(CHARACTERS.flatMap(({ allies = [], clip }) => allies.map((id) => [id, clip] as const)));

/** The card a power comes from. */
export interface PowerSource {
  readonly role: MotionRole;
  readonly cardId: string | null;
  /** The identity of whoever controls it. */
  readonly identityId: string | null;
  /** It is one of that identity's own cards. */
  readonly signature: boolean;
}

/** The clip of what `source` does; null for none, and the card then has only its lunge or flight. */
export function powerClip({ role, cardId, identityId, signature }: PowerSource, tone: MotionTone): PowerClip | null {
  if (tone !== "damage" || cardId === null) return null;
  if (role === "ally") return ALLIES.get(cardId) ?? null;
  const hero = identityId === null ? undefined : HEROES.get(identityId);
  // An event is the character's own doing; an upgrade or support anyone can have need not be.
  const theirs = role === "hero" || role === "event" || ((role === "upgrade" || role === "support") && signature);
  return hero && theirs ? (hero.cards?.[cardId] ?? hero.clip) : null;
}

/** Every clip these identities and allies may need, to have them ready before the first is played. */
export function clipsOf(cardIds: readonly string[]): readonly PowerClip[] {
  const clips = cardIds.flatMap((id) => {
    const hero = HEROES.get(id);
    return hero ? [hero.clip, ...Object.values(hero.cards ?? {})] : (ALLIES.get(id) ?? []);
  });
  return [...new Set(clips)];
}

/** The frame showing `t` ms from the hit, read from the clock so a slow table skips frames; null outside the clip. */
export function frameAt(t: number): number | null {
  const frame = Math.floor(((t + POWER_LEAD_MS) * SHEET.fps) / 1000);
  return frame < 0 || frame >= SHEET.frames ? null : frame;
}

export interface ClipPlace {
  /** Where the frame's hit point goes, and that point as a share of the frame. */
  readonly x: number;
  readonly y: number;
  readonly originX: number;
  readonly originY: number;
  readonly scale: number;
  /** In radians, clockwise. */
  readonly rotation: number;
  /** Mirrored, when the power comes from the right of what it hits. */
  readonly flip: boolean;
}

const MOST_TURN = Math.PI / 3;
const REACH = Math.hypot(HIT.x - FIGURE.x, HIT.y - FIGURE.y);
const DRAWN_TURN = Math.atan2(HIT.y - FIGURE.y, HIT.x - FIGURE.x);
const clamp = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));

/**
 * Lays a clip so its figure stands at the card it comes from and it lands on the middle of what it hits. It is turned
 * and sized for that only as far as it still looks right, and what it hits wins. `marks` are left upright on the target.
 */
export function placeClip(
  clip: PowerClip,
  from: Point,
  target: Rect,
  tableHeight: number,
): { readonly power: ClipPlace; readonly marks: ClipPlace } {
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const flip = from.x > x;
  const share = HIT.x / SHEET.frameWidth;
  const at = { x, y, originX: flip ? 1 - share : share, originY: HIT.y / SHEET.frameHeight, flip };
  const full = target.height / HIT.height;
  const most = (tableHeight * 1.15) / SHEET.frameHeight;
  const reach = Math.hypot(x - from.x, y - from.y) / REACH;
  const turn = FROM_ABOVE.has(clip)
    ? 0
    : clamp(Math.atan2(y - from.y, Math.abs(x - from.x)) - DRAWN_TURN, -MOST_TURN, MOST_TURN);
  return {
    power: {
      ...at,
      scale: Math.min(most, clamp(reach, full * 0.7, full * 1.25)),
      rotation: flip ? -turn : turn,
    },
    marks: { ...at, scale: full / MARKS_SHARE, rotation: 0 },
  };
}
