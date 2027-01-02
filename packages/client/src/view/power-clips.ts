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
/** The way there of one who first shows as they leap (`leap` in `scripts/powers/moves.js`). */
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
  /**
   * When its marks can first be seen, if it touches the card before the blow, in ms from the hit. Its `dash` is over by
   * then, or what it hits with would still be beside the card.
   */
  readonly marksFrom?: number;
  /**
   * Until when a card it defeats stays on the table, in ms from the hit: for one who still touches it later than half a
   * second after the blow, or whose marks the blow's own light hides that long. They start to fade 150 ms before.
   */
  readonly holds?: number;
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
  // The cocoon stays on his card until it bursts.
  "adam-warlock": {
    marks: true,
    holds: 780,
    dash: [-310, -130],
    pace: [
      { until: -360, fps: 24 },
      { until: 300, fps: 46 },
      { until: 750, fps: 26 },
      { until: 1750, fps: 6.2 },
    ],
  },
  angel: {
    marks: true,
    prints: "figure",
    holds: 1100,
    dash: [-550, -360],
    pace: [
      { until: -260, fps: 30 },
      { until: 340, fps: 45 },
      { until: 930, fps: 23.7 },
      { until: 1500, fps: 7 },
    ],
  },
  "ant-man": { marks: true, prints: "card" },
  // He draws it out of what he hits, so he is where he shoots from before that starts.
  bishop: {
    marks: true,
    prints: "figure",
    holds: 950,
    marksFrom: -450,
    dash: [-545, -455],
    pace: [
      { until: -250, fps: 28 },
      { until: 300, fps: 48 },
      { until: 750, fps: 26 },
      { until: 1750, fps: 6.2 },
    ],
  },
  "black-panther": { marks: true, holds: 750, prints: "figure", pace: BUSY, dash: LEAP },
  "black-widow": { marks: true, prints: "figure", holds: 860, pace: BUSY, dash: LEAP },
  cable: {
    marks: true,
    prints: "figure",
    holds: 1090,
    // The first shot is run backwards before the second, whose hole then stays up.
    pace: [
      { until: -200, fps: 28 },
      { until: 640, fps: 37 },
      { until: 1100, fps: 18 },
      { until: 1600, fps: 8 },
    ],
  },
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
  // The dice come to rest well after the round has landed.
  domino: {
    marks: true,
    holds: 1300,
    dash: [-POWER_LEAD_MS, -415],
    pace: [
      { until: -420, fps: 18 },
      { until: 60, fps: 48 },
      { until: 640, fps: 34 },
      { until: 1400, fps: 9.25 },
    ],
  },
  drax: { marks: true, upright: true, stands: { x: 250, y: 175 }, dash: LEAP },
  drs: {},
  echo: { marks: true },
  elektra: { marks: true, prints: "figure", pace: STEADY },
  // He hangs before he dives, and Redwing is not done until well after him.
  falcon: {
    marks: true,
    prints: "figure",
    holds: 960,
    dash: [-550, -420],
    pace: [
      { until: -400, fps: 30 },
      { until: -210, fps: 15 },
      { until: 130, fps: 45 },
      { until: 260, fps: 15 },
      { until: 360, fps: 25 },
      { until: 980, fps: 31.5 },
      { until: 1190, fps: 30 },
    ],
  },
  gambit: { marks: true, holds: 790 },
  gamora: { marks: true, prints: "figure" },
  // Three beats of the drum, the last 370 ms after the blow.
  "ghost-spider": { marks: true, pace: STEADY, dash: LEAP },
  groot: { holds: 880 },
  hawkeye: {},
  hercules: { marks: true, holds: 1000 },
  hulk: { marks: true, holds: 730 },
  hulkling: { marks: true },
  iceman: {
    marks: true,
    holds: 900,
    // The card stays frozen while he slaps it in passing, and the ice creaks.
    pace: [
      { until: -200, fps: 30 },
      { until: 700, fps: 32 },
      { until: 1200, fps: 20 },
      { until: 1800, fps: 7 },
    ],
  },
  "iron-fist": { marks: true },
  "iron-man": { marks: true },
  // Her first arrowhead lands well before the third, whose burn is still molten after it.
  ironheart: {
    marks: true,
    prints: "figure",
    marksFrom: -260,
    dash: [-POWER_LEAD_MS, -265],
    pace: [
      { until: -240, fps: 32 },
      { until: 300, fps: 52 },
      { until: 700, fps: 22 },
      { until: 1500, fps: 8.5 },
    ],
  },
  // She has hold of the card from here on.
  "jessica-jones": { marks: true, onCard: true, dash: [-POWER_LEAD_MS, -340], marksFrom: -310 },
  // The big shell bursts half a second after the blow, and its glitter is a long time coming down.
  jubilee: {
    marks: true,
    holds: 1290,
    pace: [
      { until: -250, fps: 22 },
      { until: 950, fps: 27 },
      { until: 1500, fps: 17 },
      { until: 2100, fps: 9 },
    ],
  },
  "luke-cage": { marks: true },
  // Her portal opens under the card before her sword comes up through it.
  magik: { marks: true, around: true, marksFrom: -250 },
  magneto: {},
  // Her dot finds the spot before her three shots; her team's dots and their volley come after.
  "maria-hill": {
    marks: true,
    prints: "figure",
    holds: 900,
    marksFrom: -440,
    dash: [-POWER_LEAD_MS, -445],
    pace: [
      { until: -220, fps: 26 },
      { until: 120, fps: 36 },
      { until: 820, fps: 32 },
      { until: 1500, fps: 14.25 },
    ],
  },
  // His tag is sprayed after the blast, and its paint is still running well after that.
  miles: {
    marks: true,
    holds: 900,
    pace: [
      { until: -200, fps: 28 },
      { until: 690, fps: 40 },
      { until: 1500, fps: 10 },
    ],
  },
  msm: {},
  nebula: { marks: true, prints: "figure", holds: 790, pace: BUSY, dash: LEAP },
  "nick-fury": { marks: true },
  // He is on the card after the number has gone, and his smoke after him.
  nightcrawler: {
    marks: true,
    prints: "figure",
    holds: 1300,
    marksFrom: -340,
    dash: [-POWER_LEAD_MS, -370],
    pace: [
      { until: -320, fps: 30 },
      { until: 320, fps: 38 },
      { until: 1300, fps: 16 },
      { until: 2000, fps: 10 },
    ],
  },
  // His comet lights over his card, and the hole he burns is still cooling long after the blow.
  nova: {
    marks: true,
    dash: [-370, -40],
    pace: [
      { until: -320, fps: 16 },
      { until: 240, fps: 48 },
      { until: 700, fps: 28 },
      { until: 1500, fps: 10 },
    ],
  },
  phoenix: { marks: true },
  psylocke: { dash: [-400, -100] },
  quicksilver: {
    marks: true,
    prints: "figure",
    stands: { x: 294, y: 161 },
    dash: [-520, -420],
    pace: [
      { until: -240, fps: 50 },
      { until: 0, fps: 100 / 3 },
      { until: 450, fps: 100 / 3 },
      { until: 780, fps: 30 },
      { until: 1700, fps: 5.4 },
    ],
  },
  // He is thrown out of sight, and comes back to see his barrel pop.
  rocket: {
    marks: true,
    holds: 950,
    pace: [
      { until: -220, fps: 24 },
      { until: 460, fps: 40 },
      { until: 1000, fps: 25 },
      { until: 1600, fps: 7.95 },
    ],
  },
  rogue: { marks: true },
  "scarlet-witch": {
    marks: true,
    holds: 900,
    // The card splits into other realities, and what they leave on it stays to be seen.
    pace: [
      { until: -200, fps: 25 },
      { until: 480, fps: 42 },
      { until: 900, fps: 21 },
      { until: 1500, fps: 11 },
    ],
  },
  // Lockheed's fire comes after her, and the card is still smouldering long after it.
  shadowcat: {
    marks: true,
    holds: 1130,
    marksFrom: -150,
    pace: [
      { until: -250, fps: 25 },
      { until: 900, fps: 29 },
      { until: 1300, fps: 20 },
      { until: 1900, fps: 8 },
    ],
  },
  "she-hulk": { marks: true },
  // Her third shot lands 220 ms after the first, and its ring takes as long again.
  shuri: { marks: true, prints: "figure", pace: STEADY },
  // Her threads reach the card before the blow, each at its own place on it, and she pulls them tight after it.
  silk: {
    marks: true,
    upright: true,
    stands: { x: 300, y: 163 },
    dash: [-POWER_LEAD_MS, -255],
    marksFrom: -120,
    holds: 800,
    pace: STEADY,
  },
  "sp-dr": { marks: true, holds: 930, upright: true, stands: { x: 360, y: 110 }, dash: [-460, -300], pace: STEADY },
  spectrum: { marks: true },
  "spider-ham": {},
  "spider-man": { marks: true },
  "spider-man-kick": {},
  "spider-woman": { marks: true, holds: 900, upright: true, stands: { x: 250, y: 135 }, pace: STEADY },
  // Four beats and the drop: each element marks its own quarter before all of them mark the middle.
  "star-lord": {
    marks: true,
    prints: "figure",
    holds: 730,
    marksFrom: -330,
    dash: [-POWER_LEAD_MS, -335],
    pace: [
      { until: -420, fps: 18 },
      { until: 420, fps: 40 },
      { until: 900, fps: 22 },
      { until: 1450, fps: 11.8 },
    ],
  },
  storm: { marks: true, sky: true, upright: true, stays: true },
  // His hammer is raised over his card, and only then crosses the table.
  thor: { marks: true, holds: 750, upright: true, stands: { x: 207, y: 185 }, dash: [-260, -40] },
  tigra: { marks: true, prints: "figure", holds: 840, pace: BUSY, dash: LEAP },
  valkyrie: { marks: true, prints: "figure", pace: STEADY },
  venom: {},
  vision: { marks: true, holds: 730 },
  // The last missile waits in the card before it goes off.
  "war-machine": {
    marks: true,
    prints: "figure",
    holds: 850,
    marksFrom: -385,
    dash: [-POWER_LEAD_MS, -390],
    pace: [
      { until: -250, fps: 20 },
      { until: 760, fps: 36 },
      { until: 1650, fps: 12.25 },
    ],
  },
  // Her first sting lands well before the hit.
  wasp: { marks: true, prints: "figure", dash: [-POWER_LEAD_MS, -300], marksFrom: -300 },
  "winter-soldier": { marks: true },
  wolverine: { marks: true, prints: "figure" },
  // Two punches, the second after the clapper, and the dents stay lit.
  "wonder-man": {
    marks: true,
    prints: "figure",
    marksFrom: -340,
    dash: [-545, -350],
    pace: [
      { until: -360, fps: 44 },
      { until: 300, fps: 49 },
      { until: 600, fps: 22 },
      { until: 1700, fps: 6 },
    ],
  },
  "x-23": { marks: true, holds: 750, prints: "figure", pace: BUSY, dash: LEAP },
} satisfies Record<string, ClipSpec>;
export type PowerClip = keyof typeof SPECS;
export const CLIPS: Readonly<Record<PowerClip, ClipSpec>> = SPECS;

const paceOf = (clip: PowerClip): Pace => CLIPS[clip].pace ?? PACE;
/** When a clip is over, in ms from the hit. */
export const powerAfterMs = (clip: PowerClip): number => paceOf(clip).at(-1)!.until;

/** How much longer than most a clip takes, which its motion may take longer too. */
export const powerExtraMs = (clip: PowerClip): number => Math.max(0, powerAfterMs(clip) - USUAL_AFTER_MS);

/** Until when a card it defeats stays on the table, in ms from the hit: 0 for no longer than any other. */
export const powerHoldsMs = (clip: PowerClip): number =>
  CLIPS[clip].draws ? powerAfterMs(clip) : (CLIPS[clip].holds ?? 0);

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
  // Spider-Woman
  { identity: "04031a", clip: "spider-woman", allies: ["01011", "27041", "52033"] },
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
  // Quicksilver
  { identity: "14001a", clip: "quicksilver", allies: ["15002"] },
  // Scarlet Witch
  { identity: "15001a", clip: "scarlet-witch", allies: ["14002", "58014"] },
  // Groot
  { identity: "16001a", clip: "groot", allies: ["16047"] },
  // Rocket Raccoon
  { identity: "16029a", clip: "rocket", allies: ["16019"] },
  // Star-Lord
  { identity: "17001a", clip: "star-lord", allies: ["20016"] },
  // Gamora
  { identity: "18001a", clip: "gamora", allies: ["19020", "22002"] },
  // Drax
  { identity: "19001a", clip: "drax", allies: ["18019"] },
  // Venom
  { identity: "20001a", clip: "venom", allies: ["22013", "27190"] },
  // Spectrum
  { identity: "21001a", clip: "spectrum", allies: ["53018"] },
  // Adam Warlock
  { identity: "21031a", clip: "adam-warlock", allies: ["17011", "53014"] },
  // Nebula
  { identity: "22001a", clip: "nebula", allies: ["18002"] },
  // War Machine
  { identity: "23001a", clip: "war-machine", allies: ["01030", "04020"] },
  // Valkyrie
  { identity: "25001a", clip: "valkyrie", allies: ["06012", "62014"] },
  // Vision
  { identity: "26001a", clip: "vision", allies: ["01068"] },
  // Ghost-Spider
  { identity: "27001a", clip: "ghost-spider", allies: ["27048"] },
  // Spider-Man (Miles Morales)
  { identity: "27030a", clip: "miles", allies: ["13019", "27011"] },
  // Nova (Sam Alexander)
  { identity: "28001a", clip: "nova", allies: ["05012"] },
  // Ironheart, in each of her three versions
  { identity: "29001a", clip: "ironheart", allies: ["13018"] },
  { identity: "29002a", clip: "ironheart" },
  { identity: "29003a", clip: "ironheart" },
  // Spider-Ham
  { identity: "30001a", clip: "spider-ham", allies: ["31021"] },
  // SP//dr
  { identity: "31001a", clip: "sp-dr", allies: ["30021"] },
  // Colossus
  { identity: "32001a", clip: "colossus", allies: ["32048", "35021", "45031"] },
  // Shadowcat
  { identity: "32030a", clip: "shadowcat", allies: ["32002", "46019"] },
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
  // Cable
  { identity: "40001a", clip: "cable", allies: ["44002", "45011"] },
  // Domino
  { identity: "40037a", clip: "domino", allies: ["41031"] },
  // Psylocke
  { identity: "41001a", clip: "psylocke", allies: ["35013", "42002"] },
  // Angel
  { identity: "42001a", clip: "angel", allies: ["33019", "41003"] },
  // X-23
  { identity: "43001a", clip: "x-23", allies: ["45012"] },
  // Deadpool
  { identity: "44001a", clip: "deadpool", allies: ["40024"] },
  // Bishop
  { identity: "45001a", clip: "bishop", allies: ["37011"] },
  // Magik
  { identity: "45030a", clip: "magik", allies: ["32042"] },
  // Iceman
  { identity: "46001a", clip: "iceman", allies: ["38010"] },
  // Jubilee
  { identity: "47001a", clip: "jubilee", allies: ["35003", "32088b"] },
  // Nightcrawler
  { identity: "48001a", clip: "nightcrawler", allies: ["32011"] },
  // Magneto
  { identity: "49001a", clip: "magneto", allies: ["32172b"] },
  // Maria Hill
  { identity: "50001a", clip: "maria-hill", allies: ["01067", "50036"] },
  // Nick Fury
  { identity: "50034a", clip: "nick-fury", allies: ["01084", "08019", "50002"] },
  // Black Panther (Shuri)
  { identity: "51001a", clip: "shuri", allies: ["01041"] },
  // Silk
  { identity: "52001a", clip: "silk", allies: ["27010"] },
  // Falcon
  { identity: "53001a", clip: "falcon", allies: ["03011", "23014"] },
  // Winter Soldier
  { identity: "54001a", clip: "winter-soldier", allies: ["08002", "53035"] },
  // Tigra
  { identity: "56001a", clip: "tigra", allies: ["01051"] },
  // Hulkling
  { identity: "56029a", clip: "hulkling" },
  // Wonder Man
  { identity: "58001a", clip: "wonder-man", allies: ["03014"] },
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
/** The most of the table's height what is hit takes up: one who fills a side of the table is a card on it. */
export const MOST_HIT = 0.36;
const REACH = Math.hypot(HIT.x - FIGURE.x, HIT.y - FIGURE.y);
/**
 * How far to the side of the hit one who stands beside it reaches, in a frame's own pixels: their body, and Deadpool's
 * sword, whose room is left for anyone. With room for neither, they are made smaller only until the body fits: a blade
 * may run off a phone, and what they draw stays as large as it can.
 */
const BODY_BESIDE = 240;
const SWORD_BESIDE = 302;
/** How far one who is never turned reaches behind where they stand. */
const HALF_BODY = 60;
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
 * short of its card, `dash` being the way back to it. A `sky` lies upright over the target. One who has hold of a card
 * is the size of that card's marks, unless it is a `side` of the table.
 */
export function placeClip(
  clip: PowerClip,
  from: Point,
  target: Rect,
  table: Size,
  side = false,
): { readonly power: ClipPlace; readonly sky: ClipPlace; readonly dash: Point } {
  const { upright, stays, draws, onCard, stands: { x: across, y: up } = FIGURE } = CLIPS[clip];
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const full = fullScale(target, table);
  const right = from.x > x;
  const beside = draws || onCard;
  // Storm rises from her own card, wherever that is.
  const placed = beside || (upright && !stays);
  const needs = (upright ? HIT.x - across + HALF_BODY : SWORD_BESIDE) * full;
  const room = (right ? table.width - x : x) >= needs;
  const flip = placed && !room ? x < table.width / 2 : right;
  const at = { x, y, flip };
  const sky = { ...at, scale: full * 1.5, rotation: 0 };
  if (stays) {
    const mirror = flip ? -1 : 1;
    const risen = { x: from.x + (HIT.x - across) * full * mirror, y: from.y + (HIT.y - up) * full };
    return { power: { ...risen, flip, scale: full, rotation: 0 }, sky, dash: { x: 0, y: 0 } };
  }
  const scale = beside
    ? Math.min(onCard && !side ? target.height / HIT.height : full, Math.max(x, table.width - x) / BODY_BESIDE)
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
  const { power } = placeClip(clip, from, target, table, side);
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
