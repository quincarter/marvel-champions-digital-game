/**
 * The motion of a form change and of a card leaving or joining a second deck, on a table of loose cards
 * (`loose-motion.ts` asks for it). What a form or a deck looks like is one table each, keyed by what the engine says:
 * a face's traits, a form card's name, a deck's name. One not listed turns over or flies plainly.
 */
import type { AnimationSound } from "./animation-sounds.js";
import { cueFor, type MotionCue } from "./motion-sounds.js";
import type { GameEvent, InstanceId, PlayerId, ZoneId } from "@mc/engine";
import { SIDE_GROW_SWAP_MS } from "./side-picture.js";

export type FormStyle = "flip" | "grow" | "shrink" | "solid" | "phase" | "energy";

/** Where a card on the move is found: a card on the table, or a pile's box. */
export type Place =
  | { readonly kind: "card"; readonly id: InstanceId }
  | {
      readonly kind: "pile";
      readonly pile: "separateDeck" | "separateDiscard" | "encounterDeck" | "encounterDiscard";
      readonly playerId?: PlayerId;
      readonly name?: string;
    };

export type SpecialWord = "giant" | "tiny" | "ninja" | "laborDone";

export type SpecialAct =
  /** The identity card changes: it turns over, grows, shrinks, turns solid or see-through, or takes on a color. */
  | {
      readonly kind: "form";
      readonly card: InstanceId;
      readonly playerId: PlayerId;
      readonly style: FormStyle;
      readonly tint: number;
      readonly word: SpecialWord | { readonly name: string } | null;
      /** When the word is stamped. */
      readonly wordAt: number;
      /** The form card the color comes from. */
      readonly source: InstanceId | null;
      readonly start: number;
      /** The new face is up, or lands. */
      readonly turn: number;
      readonly end: number;
      /** When the held table is let go: from then to `start` the old face is kept up over it. */
      readonly tableAt: number;
    }
  /** A form card turns over where it lies. */
  | {
      readonly kind: "turn";
      readonly card: InstanceId;
      readonly playerId: PlayerId;
      readonly start: number;
      readonly turn: number;
      readonly end: number;
      readonly tableAt: number;
    }
  | {
      readonly kind: "travel";
      readonly card: InstanceId;
      readonly from: Place;
      readonly to: Place;
      readonly face: "front" | "back";
      /** Held up large on the way, so it can be read. */
      readonly held: boolean;
      /** When it comes out: until then it is not to be seen. */
      readonly off: number;
      /** It turns over on the way, up to `face` from the other side: narrowed to its edge at `at`, over `half` each way. */
      readonly flip: { readonly at: number; readonly half: number } | null;
      readonly start: number;
      readonly land: number;
      readonly end: number;
      readonly word: { readonly word: SpecialWord; readonly at: number; readonly tint: number } | null;
      /** Until then the table still draws a card leaving it, so its place is shown empty under the copy. */
      readonly tableAt: number;
    }
  /** The table takes on a color; `flash` is when lightning shows. */
  | {
      readonly kind: "wash";
      readonly tint: number;
      readonly start: number;
      readonly flash: number | null;
      readonly end: number;
    };

/** What the identity's face prints, which says how it changes. */
export interface FaceFacts {
  readonly traits: readonly string[];
  readonly name: string;
}

export interface SpecialInput {
  readonly events: readonly GameEvent[];
  /** The seat's identity card and its face after the command. */
  readonly identity: (playerId: PlayerId) => (FaceFacts & { readonly id: InstanceId }) | null;
  readonly cardId: (id: InstanceId) => string | null;
  /** The second deck a card belongs to, or null: a card played out of one passes through no pile on its way. */
  readonly deckOf: (id: InstanceId) => string | null;
  /** The character is drawn as a whole side of the table, whose own picture changes (`view/side-picture.ts`). */
  readonly onSide: (id: InstanceId) => boolean;
  /** The seat whose hero is drawn: nobody else's change of form shows, so none is waited for. Null for every seat. */
  readonly seat: PlayerId | null;
}

const JOLT = {
  wide: { most: 20, least: 5, perPx: 80, msPerPx: 0.22 },
  phone: { most: 11, least: 3, perPx: 50, msPerPx: 0.35 },
};

/** How high a card `far` px from a heavy landing hops, and how long after it: less and later the further off. */
export function jolt(far: number, phone: boolean): { readonly high: number; readonly wait: number } {
  const { most, least, perPx, msPerPx } = phone ? JOLT.phone : JOLT.wide;
  return { high: Math.max(least, most - far / perPx), wait: far * msPerPx };
}

/** How long a stamped word stays up. */
export const WORD_MS = 1000;
/** A plain flip stamps the other side's name once that side shows; any other word comes as the new face lands. */
const FLIP_WORD_AT = 360;
/** An energy's name waits for its color to reach the hero. */
const ENERGY_WORD_AT = 520;
/** A form card turns over, comes forward and settles again; its hero turns as it shows its new side. */
const FORM_CARD = { turn: 200, total: 820 };

const FORM_TIMES: Record<FormStyle, { readonly turn: number; readonly total: number }> = {
  flip: { turn: 230, total: 650 },
  grow: { turn: 760, total: 1000 },
  shrink: { turn: 560, total: 1000 },
  solid: { turn: 620, total: 1670 },
  phase: { turn: 500, total: 1670 },
  energy: { turn: 230, total: 650 },
};
/** Each change's sounds, and the moment each one is for. */
const FORM_SOUNDS: Record<FormStyle, readonly (readonly [AnimationSound, number])[]> = {
  flip: [["form-change", FORM_TIMES.flip.turn]],
  grow: [
    ["form-grow", FORM_TIMES.grow.turn],
    ["giant-lands", FORM_TIMES.grow.turn],
  ],
  shrink: [["form-shrink", 0]],
  solid: [["form-solid", FORM_TIMES.solid.turn]],
  phase: [["form-phase", 650]],
  energy: [["form-energy", 0]],
};
const FORM_TINT: Record<FormStyle, number> = {
  flip: 0x8a6a1c,
  grow: 0xc8102e,
  shrink: 0x2471b8,
  solid: 0xb8860b,
  phase: 0x3a9d8f,
  energy: 0xd9941a,
};
/** A form card's name to the way it changes its hero; `formType` "energy" forms not listed take the plain color. */
const MASS_FORMS: Readonly<Record<string, FormStyle>> = {
  Dense: "solid",
  Solid: "solid",
  Intangible: "phase",
  Phased: "phase",
};
const ENERGY_TINTS: Readonly<Record<string, number>> = { Gamma: 0x2f9e3f, Photon: 0x2f8fd6, Pulsar: 0xd9941a };
/** Clear Skies, Hurricane, Thunderstorm, Blizzard. */
const WEATHER: Readonly<
  Record<string, { readonly tint: number; readonly sound: AnimationSound; readonly thunder?: true }>
> = {
  "36002": { tint: 0xc98a12, sound: "weather-sun" },
  "36003": { tint: 0x2471b8, sound: "weather-wind" },
  "36004": { tint: 0x5a4a86, sound: "weather-thunder", thunder: true },
  "36005": { tint: 0x4aa3c7, sound: "weather-blizzard" },
};

interface DeckMove {
  readonly total: number;
  readonly land: number;
  /** When the table shows what it did. */
  readonly effect: number;
  readonly held?: true;
  readonly word?: { readonly word: SpecialWord; readonly at: number; readonly tint: number };
  /** How long it waits before it comes out, while the table says why. */
  readonly off?: number;
  /** It turns face up as it comes out of the deck. */
  readonly turns?: true;
  /** How the card it replaces goes back into the deck, turning face down. */
  readonly back?: { readonly total: number; readonly flipAt: number };
  /** The card's effect is the card's own doing, never a character going to its target. */
  readonly claimsHits?: true;
  /** What it sounds like before it lands, and when. */
  readonly sounds?: readonly (readonly [AnimationSound, number])[];
}
const DECK_MOVES: Readonly<Record<string, DeckMove>> = {
  Ninja: {
    total: 1660,
    land: 720,
    effect: 720,
    // The word is at its biggest as its sound comes.
    word: { word: "ninja", at: 660, tint: 0x7a1f8a },
    sounds: [
      ["ninja-blade", 0],
      ["word-stamp", 820],
    ],
  },
  Invocation: {
    total: 1900,
    land: 1500,
    effect: 1060,
    held: true,
    claimsHits: true,
    sounds: [
      ["event-rise", 0],
      ["event-strike", 1060],
    ],
  },
  // A card coming into play has no place on the held table to fly to, so the table is let go as it sets off.
  Weather: { total: 1800, land: 1500, effect: 1, held: true, turns: true, back: { total: 720, flipAt: 590 } },
  Gift: {
    total: 2950,
    land: 2650,
    off: 1150,
    effect: 520,
    held: true,
    turns: true,
    word: { word: "laborDone", at: 520, tint: 0x8a6a1c },
    // The word is at its biggest as its sound comes.
    sounds: [["triumph", 680]],
  },
  Sense: { total: 1500, land: 1500, effect: 1500, held: true, sounds: [["event-rise", 0]] },
};
/** A card held up turns face up on its way there, and one only passing through turns as it arrives. */
const HELD_FLIP = { at: 315, half: 135 };
const PASSING_FLIP_HALF = 58;
const PLAIN_MOVE: DeckMove = { total: 1100, land: 900, effect: 1 };
const WEATHER_WASH = { from: 150, to: 1450, flash: 600 };
const MOVES_MOST = 3;

const PILES: ReadonlySet<string> = new Set(["separateDeck", "separateDiscard", "encounterDeck", "encounterDiscard"]);

function placeOf(zone: ZoneId, card: InstanceId): Place | null {
  if (zone.kind === "attachment") return { kind: "card", id: zone.hostInstanceId };
  if (zone.kind === "playArea") return { kind: "card", id: card };
  if (!PILES.has(zone.kind)) return null;
  return {
    kind: "pile",
    pile: zone.kind as Extract<Place, { kind: "pile" }>["pile"],
    ...("playerId" in zone ? { playerId: zone.playerId } : {}),
    ...("name" in zone ? { name: zone.name } : {}),
  };
}

/**
 * The second deck a move leaves or joins, or null for any other move. A spent discard shuffled back into its deck is a
 * shuffle, not a flight per card.
 */
export function secondDeckOf(
  { from, to }: { readonly from: ZoneId; readonly to: ZoneId },
  home: string | null,
): string | null {
  if (from.kind === "separateDiscard") return null;
  if (from.kind === "resolving" && home !== null) return home;
  if (from.kind === "separateDeck") return from.name;
  return to.kind === "separateDeck" || to.kind === "separateDiscard" ? to.name : null;
}

const HIDDEN_AT: ReadonlySet<string> = new Set(["encounterDeck", "deck", "hand"]);

export interface SpecialPlan {
  readonly acts: readonly SpecialAct[];
  readonly cues: readonly MotionCue[];
  /** When the table may show the new state; 0 with nothing to show. */
  readonly releaseAt: number;
  readonly endAt: number;
  /** Cards flown here, whose ordinary travel chip is not drawn too. */
  readonly flown: ReadonlySet<InstanceId>;
  /** When an Invocation's effect shows, if one was cast: its hits are bursts here then, not anyone's lunge. */
  readonly claimsAt: number | null;
}

interface Found {
  /** A change of face: of several on one card only one plays, since all would show the same two faces. */
  readonly face?: { readonly key: string; readonly plain: boolean };
  /** The card changing, which finishes what it is doing first. */
  readonly on?: InstanceId;
  /** Moves of one deck go at once: one card out as the other comes in. */
  readonly deck?: string;
  readonly length: number;
  readonly release: number;
  readonly place: (start: number) => readonly SpecialAct[];
  readonly cues: readonly MotionCue[];
}

/** `startAt`: when what came before lets the next thing begin; `cap`: nothing runs past it. */
export function planSpecialMoves(
  input: SpecialInput,
  startAt: number,
  cap: number,
  /** When a card is done with its own blow; a change of its face waits for that. */
  busyUntil: ReadonlyMap<InstanceId, number> = new Map(),
): SpecialPlan {
  const { events } = input;
  const found: Found[] = [];
  const flown = new Set<InstanceId>();
  let claims: number | null = null;
  let moves = 0;
  const changedForm = new Set(events.flatMap((e) => (e.type === "additionalFormChanged" ? [e.playerId] : [])));
  const shows = (playerId: PlayerId): boolean => input.seat === null || playerId === input.seat;
  for (const event of events) {
    if (event.type === "cardMoved") {
      const deck = secondDeckOf(event, input.deckOf(event.instanceId));
      if (deck === null) continue;
      // A card that resolved out of its deck (an Invocation, a Sense) is in no zone on screen: it flies from the deck.
      const origin: ZoneId =
        event.from.kind === "resolving"
          ? { kind: "separateDeck", playerId: event.from.playerId, name: deck }
          : event.from;
      const from = placeOf(origin, event.instanceId);
      const to = placeOf(event.to, event.instanceId);
      if (!from || !to || moves >= MOVES_MOST) continue;
      moves++;
      const how = DECK_MOVES[deck] ?? PLAIN_MOVE;
      const card = event.instanceId;
      flown.add(card);
      const entering = origin.kind === "separateDeck" && event.to.kind === "playArea";
      const weather = deck === "Weather" && entering ? WEATHER[input.cardId(card) ?? ""] : undefined;
      const returning = origin.kind === "playArea" && event.to.kind === "separateDeck" ? how.back : undefined;
      const back = returning !== undefined || HIDDEN_AT.has(event.to.kind);
      const total = returning?.total ?? how.total;
      const land = returning?.total ?? how.land;
      const off = returning ? 0 : (how.off ?? 0);
      const flip = returning
        ? { at: returning.flipAt, half: PASSING_FLIP_HALF }
        : how.turns && origin.kind === "separateDeck"
          ? { at: off + HELD_FLIP.at, half: HELD_FLIP.half }
          : null;
      found.push({
        deck,
        length: total,
        release: how.effect,
        place: (start) => {
          if (how.claimsHits) claims = start + how.effect;
          const travel: SpecialAct = {
            kind: "travel",
            card,
            from,
            to,
            face: back ? "back" : "front",
            held: how.held === true && !returning,
            flip: flip && { at: start + flip.at, half: flip.half },
            start,
            off: start + off,
            land: start + land,
            end: start + total,
            word: how.word ? { ...how.word, at: start + how.word.at } : null,
            tableAt: 0,
          };
          if (!weather) return [travel];
          return [
            {
              kind: "wash",
              tint: weather.tint,
              start: start + WEATHER_WASH.from,
              flash: weather.thunder ? start + WEATHER_WASH.flash : null,
              end: start + WEATHER_WASH.to,
            },
            travel,
          ];
        },
        cues: [
          ...(how.sounds ?? []).map(([sound, at]) => cueFor(sound, at)),
          ...(weather ? [cueFor(weather.sound, WEATHER_WASH.from)] : []),
          ...(weather?.thunder ? [cueFor("lightning", WEATHER_WASH.flash)] : []),
          // The one going back in makes no landing of its own.
          ...(returning ? [] : [cueFor("card-lands", how.land)]),
        ],
      });
    } else if (event.type === "formChanged") {
      if (!shows(event.playerId)) continue;
      const face = input.identity(event.playerId);
      // A form card's change says the style of its own.
      if (!face || (changedForm.has(event.playerId) && event.to === "hero")) continue;
      const style: FormStyle =
        event.to === "hero" && face.traits.includes("GIANT")
          ? "grow"
          : event.to === "hero" && face.traits.includes("TINY")
            ? "shrink"
            : "flip";
      const word = style === "grow" ? "giant" : style === "shrink" ? "tiny" : face.name ? { name: face.name } : null;
      const change = formAct(face.id, event.playerId, style, FORM_TINT[style], word, null);
      // A side shows the giant itself as it grows, so the table is let go before it lands.
      found.push(style === "grow" && input.onSide?.(face.id) ? { ...change, release: SIDE_GROW_SWAP_MS } : change);
    } else if (event.type === "additionalFormChanged") {
      if (!shows(event.playerId)) continue;
      const face = input.identity(event.playerId);
      const card = event.instanceId;
      const times = FORM_CARD;
      const style =
        event.formType === "energy" ? "energy" : event.formType === "mass" ? MASS_FORMS[event.formName] : undefined;
      found.push({
        face: { key: `turn:${card}`, plain: false },
        length: times.total,
        release: times.turn,
        place: (start) => [
          {
            kind: "turn",
            card,
            playerId: event.playerId,
            start,
            turn: start + times.turn,
            end: start + times.total,
            tableAt: 0,
          },
        ],
        cues: face && style ? [] : [cueFor("card-flipped", times.turn)],
      });
      if (face && style) {
        const tint = style === "energy" ? (ENERGY_TINTS[event.formName] ?? FORM_TINT.energy) : FORM_TINT[style];
        found.push(formAct(face.id, event.playerId, style, tint, { name: event.formName }, card));
      }
    }
  }

  // The last change with a look of its own, else the last one.
  const kept = new Map<string, Found>();
  for (const each of found) {
    if (!each.face) continue;
    const other = kept.get(each.face.key);
    if (!other || !each.face.plain || other.face!.plain) kept.set(each.face.key, each);
  }

  const acts: SpecialAct[] = [];
  const cues: MotionCue[] = [];
  let start = startAt;
  let releaseAt = 0;
  let last: { readonly deck: string | undefined; readonly at: number } | null = null;
  // A deck's moves start together, so all of them by the longest.
  const longest = (each: Found): number =>
    Math.max(
      ...found.map((other) => (each.deck !== undefined && other.deck === each.deck ? other.length : 0)),
      each.length,
    );
  for (const each of found) {
    if (each.face && kept.get(each.face.key) !== each) continue;
    const free = each.on === undefined ? start : Math.max(start, busyUntil.get(each.on) ?? 0);
    // What would run past the cap starts sooner, over what came before, rather than be dropped.
    const at: number =
      last && each.deck !== undefined && each.deck === last.deck
        ? last.at
        : Math.max(0, Math.min(free, cap - longest(each)));
    last = { deck: each.deck, at };
    const made = each.place(at);
    acts.push(...made);
    for (const cue of each.cues) {
      const said = { name: cue.name, at: at + cue.at };
      if (!cues.some((other) => other.name === said.name && other.at === said.at)) cues.push(said);
    }
    if (releaseAt === 0) releaseAt = at + each.release;
    // A form card turns as its hero takes the form; anything else waits its turn.
    if (made[0]?.kind !== "turn") start = at + each.release + 150;
  }
  return {
    acts,
    cues,
    releaseAt,
    endAt: Math.max(0, ...acts.map(goneAt)),
    flown,
    claimsAt: claims,
  };
}

/** When nothing of it shows any more: a word may outlast the card it is about. */
function goneAt(act: SpecialAct): number {
  if (act.kind === "form" && act.word) return Math.max(act.end, act.wordAt + WORD_MS);
  if (act.kind === "travel" && act.word) return Math.max(act.end, act.word.at + WORD_MS);
  return act.end;
}

function formAct(
  card: InstanceId,
  playerId: PlayerId,
  style: FormStyle,
  tint: number,
  word: Extract<SpecialAct, { kind: "form" }>["word"],
  source: InstanceId | null,
): Found {
  const times = FORM_TIMES[style];
  const wordAt = style === "flip" ? FLIP_WORD_AT : style === "energy" ? ENERGY_WORD_AT : times.turn;
  return {
    face: { key: `form:${card}`, plain: style === "flip" },
    on: card,
    length: word ? Math.max(times.total, wordAt + WORD_MS) : times.total,
    release: times.turn,
    place: (start) => [
      {
        kind: "form",
        card,
        playerId,
        style,
        tint,
        word,
        source,
        start,
        turn: start + times.turn,
        wordAt: start + wordAt,
        end: start + times.total,
        tableAt: 0,
      },
    ],
    cues: FORM_SOUNDS[style].map(([sound, at]) => cueFor(sound, at)),
  };
}

/** Reduced motion: a changed card only fades from its old face, and nothing flies or flashes. */
export function stillSpecial(act: SpecialAct, length: number): SpecialAct[] {
  if (act.kind === "wash") return [];
  if (act.kind === "travel")
    return [{ ...act, held: false, flip: null, start: 0, off: 0, land: 0, end: length, word: null, tableAt: 0 }];
  return [{ ...act, start: 0, turn: 0, end: length, tableAt: 0 }];
}
