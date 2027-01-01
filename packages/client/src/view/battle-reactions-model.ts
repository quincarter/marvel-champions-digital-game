/**
 * Battle banter (#1681): the villain talks and the heroes answer as a fight turns, in a campaign battle and a one-off
 * game alike. This module works out, from one command's events and the state either side of it, whether something worth
 * a remark happened (`momentsOf`), which line says it (`Reactions.observe`) and how long it stays (`Reactions.tick`).
 * Flavor only: it reads the game, and nothing here is ever an input to it. All its work is per command, none per frame.
 *
 * The moments, as this game defines them:
 *  - the villain or a hero falls under half, then under a quarter, of the engine's maximum hit points: once each per
 *    game per character and villain stage;
 *  - a side scheme is cleared; at least 3 threat, and half of what a scheme held, comes off at once;
 *  - the main scheme comes within one step of completing, meaning what the next villain phase's step one would place is
 *    enough to complete it; or a thwart brings it back from there;
 *  - the villain or a hero is stunned, confused or made tough, or gets an encounter card attached to them.
 *
 * Nothing done by Manual adjust is remarked on, and a line that stops being true before or while it shows is dropped.
 */
import {
  mainSchemeStateOf,
  mainSchemeValue,
  maxHitPoints,
  schemesInPlay,
  stepOneThreatOf,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { languageNow } from "../i18n/translate.js";
import { faceOf } from "./board-model.js";
import { SHARED_LINES, VILLAIN_LINES, type ReactionKind, type ReactionLine } from "./battle-reaction-lines.js";
import { heroWords, printedName, villainName, wordingLanguage, type BattleLine } from "./battle-story-model.js";
import { isDrawnStatus } from "./log-lines.js";
import { hashOf, seededPick } from "./seeded-pick.js";
import { LinePlace } from "./story-bubble-model.js";

/** Most important first: when one command sets off several, the first that may be said wins. */
const PRIORITY: readonly ReactionKind[] = [
  "heroQuarter",
  "villainQuarter",
  "mainEdge",
  "mainSaved",
  "heroHalf",
  "villainHalf",
  "sideCleared",
  "bigThwart",
  "heroStunned",
  "heroConfused",
  "heroTough",
  "villainStunned",
  "villainConfused",
  "villainTough",
  "heroAttached",
  "villainAttached",
];

/** Lines said in one game, at most. */
export const REACTIONS_A_GAME = 8;
/** How long a line waits for the table to be clear before it is dropped. */
export const REACTION_GRACE_MS = 4000;
/** A big share of a scheme's threat: at least this much, and at least half of what it held. */
const BIG_THWART = 3;
/** A frame after a hidden tab must not count as time passed. */
const MAX_STEP_MS = 100;

export interface ReactionMoment {
  readonly kind: ReactionKind;
  /** The hero's or villain's card instance it is about, when it is about one. */
  readonly subject?: InstanceId;
  /** The card that did it, named in the line: faceup, and not the character's own. */
  readonly card?: string | undefined;
  /** That card's id, so the name is read again in the language the line is worded in. */
  readonly cardId?: string | undefined;
  /** The scheme it is about, by card id. */
  readonly scheme?: string | undefined;
  /** A threshold crossed: these are told once a game. */
  readonly marks?: readonly string[];
  /** The villain's card and stage a hit was taken on (`villainForm`): its line is about that one alone. */
  readonly form?: string;
  /** What must still be so for the line to be true (`stillHolds`). */
  readonly status?: "stunned" | "confused" | "tough";
  readonly attachment?: InstanceId;
  readonly schemeId?: InstanceId;
  /** A thwarted scheme's threat before the command: back up to it, and the thwart is no longer news. */
  readonly held?: number;
  readonly stage?: number;
}

const seatOf = (game: GameState, id: InstanceId) => game.players.find((seat) => seat.identity.instanceId === id);
const isVillainOf = (game: GameState, id: InstanceId) => game.villains.some((villain) => villain.instanceId === id);

/** The card's name in the app language, only for a card the table can see the face of. */
function seenName(game: GameState, id: InstanceId | undefined): string | undefined {
  const card = id === undefined ? undefined : game.instances[id];
  if (!card || !card.faceup || card.facedownAs) return undefined;
  return printedName(game, card.cardId) || undefined;
}

/** `id`'s card as a moment names it: nothing for a card whose face the table cannot see. */
function namedCard(game: GameState, id: InstanceId | undefined): { card: string | undefined; cardId?: string } {
  const card = seenName(game, id);
  return card === undefined ? { card } : { card, cardId: game.instances[id!]!.cardId as string };
}

/** Hit points left as a share of the maximum; null with no finite maximum. */
function share(game: GameState, id: InstanceId, deps: EngineDeps): number | null {
  const max = maxHitPoints(game, id, deps);
  const card = game.instances[id];
  if (!card || max === undefined || !Number.isFinite(max) || max <= 0) return null;
  return (max - card.damage) / max;
}

/** One villain card on one stage, as a threshold is counted. */
const villainForm = (id: InstanceId, cardId: string, stageIndex: number): string => `${id}:${cardId}:${stageIndex}`;

function formNow(game: GameState, id: InstanceId): string | undefined {
  const villain = game.villains.find((other) => other.instanceId === id);
  return villain && villainForm(id, villain.cardId, villain.stageIndex);
}

/** Hit points left; null with no finite maximum. */
function left(game: GameState, id: InstanceId, deps: EngineDeps): number | null {
  const max = maxHitPoints(game, id, deps);
  const card = game.instances[id];
  return !card || max === undefined || !Number.isFinite(max) ? null : max - card.damage;
}

function hitMoments(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  deps: EngineDeps,
): ReactionMoment[] {
  const found: ReactionMoment[] = [];
  const hit = (side: "hero" | "villain", id: InstanceId, form: string, from: number | null): void => {
    const to = share(after, id, deps);
    if (to === null || from === null || to <= 0) return;
    const half = `half:${form}`;
    const about = side === "villain" ? { subject: id, form } : { subject: id };
    if (to < 0.25 && from >= 0.25) {
      found.push({ kind: `${side}Quarter`, ...about, marks: [`quarter:${form}`, half] });
    } else if (to < 0.5 && from >= 0.5) {
      found.push({ kind: `${side}Half`, ...about, marks: [half] });
    }
  };
  const damaged = (id: InstanceId): boolean => (after.instances[id]?.damage ?? 0) > (before.instances[id]?.damage ?? 0);
  for (const seat of after.players) {
    const id = seat.identity.instanceId;
    if (!seat.eliminated && damaged(id)) hit("hero", id, id, share(before, id, deps));
  }
  for (const villain of after.villains) {
    if (villain.defeated) continue;
    const id = villain.instanceId;
    const was = before.villains.find((other) => other.instanceId === id);
    const replaced = (reason: "swap" | "advance"): boolean =>
      events.some((event) => event.type === "villainReplaced" && event.instanceId === id && event.reason === reason);
    // A new stage, or the next villain in the defeated one's place, starts from full, whatever the last one had taken.
    const fresh = !was || was.stageIndex !== villain.stageIndex || replaced("advance");
    // A swap keeps the dial: damage is rewritten to fit the other card, so only the hit points left say it was hit.
    const struck = fresh
      ? (after.instances[id]?.damage ?? 0) > 0
      : replaced("swap")
        ? (left(after, id, deps) ?? 0) < (left(before, id, deps) ?? 0)
        : damaged(id);
    if (!struck) continue;
    hit("villain", id, villainForm(id, villain.cardId, villain.stageIndex), fresh ? 1 : share(before, id, deps));
  }
  return found;
}

/**
 * Whether the next villain phase's own step one would be enough to complete this main scheme. Never when it would
 * place nothing.
 */
function atEdge(game: GameState, id: InstanceId, deps: EngineDeps): boolean {
  const scheme = mainSchemeStateOf(game, id);
  const card = game.instances[id];
  if (!scheme || !card) return false;
  const target = mainSchemeValue(game, "targetThreat", deps, scheme);
  const toGo = target - card.threat;
  return target > 0 && toGo > 0 && toGo <= (stepOneThreatOf(game, deps, id)?.total ?? 0);
}

/** A player's own side scheme is their side of the story, not the villain's plan. */
const isPlayerScheme = (game: GameState, id: InstanceId): boolean =>
  game.cardPool[game.instances[id]?.cardId as string]?.type === "player_side_scheme";

function thwartMoments(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  deps: EngineDeps,
): ReactionMoment[] {
  const found: ReactionMoment[] = [];
  const removed = new Map<InstanceId, number>();
  const cleared = new Set<InstanceId>();
  for (const event of events) {
    if (event.type === "threatRemoved") {
      removed.set(event.schemeInstanceId, (removed.get(event.schemeInstanceId) ?? 0) + event.amount);
    } else if (event.type === "schemeDefeated" && !mainSchemeStateOf(before, event.instanceId)) {
      cleared.add(event.instanceId);
      if (!isPlayerScheme(before, event.instanceId)) found.push({ kind: "sideCleared", scheme: event.cardId });
    }
  }
  for (const [id, amount] of removed) {
    const held = before.instances[id]?.threat ?? 0;
    const card = after.instances[id];
    if (cleared.has(id) || isPlayerScheme(before, id) || !card || card.threat >= held) continue;
    if (amount >= BIG_THWART && amount * 2 >= held) {
      found.push({ kind: "bigThwart", scheme: card.cardId, schemeId: id, held });
    }
  }
  // Every main scheme, its threat moved or not: an acceleration icon coming into play brings the edge to it.
  for (const id of schemesInPlay(after)) {
    const scheme = mainSchemeStateOf(after, id);
    // Moving on to another stage is its own event on the table, not a line.
    if (!scheme || mainSchemeStateOf(before, id)?.stageIndex !== scheme.stageIndex) continue;
    const was = atEdge(before, id, deps);
    const is = atEdge(after, id, deps);
    const about = { schemeId: id, stage: scheme.stageIndex };
    if (is && !was) found.push({ kind: "mainEdge", ...about });
    else if (was && !is && removed.has(id)) found.push({ kind: "mainSaved", ...about });
  }
  return found;
}

/**
 * Whether a status's source is a card to name. A villain's or a hero's own ability is them doing it, not a card: "Rhino,
 * was it? You look dazed" would call the villain an object.
 */
function namesSource(game: GameState, source: InstanceId | undefined, on: InstanceId): boolean {
  if (source === undefined || source === on) return false;
  const type = game.cardPool[game.instances[source]?.cardId as string]?.type;
  return type !== "villain" && type !== "hero_identity";
}

const STATUS_KIND = { stunned: "Stunned", confused: "Confused", tough: "Tough" } as const;

function cardMoments(after: GameState, events: readonly GameEvent[]): ReactionMoment[] {
  const found: ReactionMoment[] = [];
  for (const event of events) {
    if (event.type === "statusGiven") {
      // No lines are written for weakened and empowered (#1827).
      if (!isDrawnStatus(event.status)) continue;
      // A status a rule keeps handing back would be remarked on for ever.
      if (event.reason === "constant") continue;
      const hero = seatOf(after, event.instanceId);
      if (!hero && !isVillainOf(after, event.instanceId)) continue;
      // Spent or removed within the same command: nothing to talk about.
      if (!after.instances[event.instanceId]?.statuses[event.status]) continue;
      const source = namesSource(after, event.sourceInstanceId, event.instanceId) ? event.sourceInstanceId : undefined;
      found.push({
        kind: `${hero ? "hero" : "villain"}${STATUS_KIND[event.status]}`,
        subject: event.instanceId,
        status: event.status,
        ...namedCard(after, source),
      });
    } else if (event.type === "cardMoved" && event.to.kind === "attachment") {
      const host = event.to.hostInstanceId;
      const hero = seatOf(after, host);
      if (!hero && !isVillainOf(after, host)) continue;
      const attached = after.instances[event.instanceId];
      // Encounter cards alone, and still there once the command is over: a player's card is their own doing.
      if (!attached || attached.attachedTo !== host || attached.ownerId !== null) continue;
      const card = seenName(after, event.instanceId);
      const kind = `${hero ? "hero" : "villain"}Attached` as const;
      if (card)
        found.push({ kind, subject: host, attachment: event.instanceId, ...namedCard(after, event.instanceId) });
    }
  }
  return found;
}

/** Whether what a waiting or shown line is about is still so in `game`. */
export function stillHolds(game: GameState, moment: ReactionMoment, deps: EngineDeps): boolean {
  if (game.outcome) return false;
  const { subject, schemeId } = moment;
  if (subject !== undefined) {
    if (seatOf(game, subject)?.eliminated) return false;
    if (game.villains.some((villain) => villain.instanceId === subject && villain.defeated)) return false;
  }
  if (moment.form !== undefined && formNow(game, subject!) !== moment.form) return false;
  switch (moment.kind) {
    case "heroHalf":
    case "villainHalf":
      return (share(game, subject!, deps) ?? 1) < 0.5;
    case "heroQuarter":
    case "villainQuarter":
      return (share(game, subject!, deps) ?? 1) < 0.25;
    case "mainEdge":
    case "mainSaved":
      return (
        mainSchemeStateOf(game, schemeId!)?.stageIndex === moment.stage &&
        atEdge(game, schemeId!, deps) === (moment.kind === "mainEdge")
      );
    case "bigThwart":
      return (game.instances[schemeId!]?.threat ?? 0) < moment.held!;
    case "sideCleared":
      return true;
    default:
      if (moment.status) return !!game.instances[subject!]?.statuses[moment.status];
      return game.instances[moment.attachment!]?.attachedTo === subject;
  }
}

/** Everything in one command worth a remark, most important first. */
export function momentsOf(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  deps: EngineDeps,
): ReactionMoment[] {
  // Setup is the battle opening; the end is the Game Over screen's; a Manual adjust is the player's own bookkeeping.
  if (after.outcome || before.step.phase === "setup") return [];
  if (events.some((event) => event.type === "manualAdjustment")) return [];
  const standing = ({ subject }: ReactionMoment): boolean => {
    if (subject === undefined) return true;
    if (seatOf(after, subject)?.eliminated) return false;
    return !after.villains.some((villain) => villain.instanceId === subject && villain.defeated);
  };
  return [
    ...hitMoments(before, after, events, deps),
    ...thwartMoments(before, after, events, deps),
    ...cardMoments(after, events),
  ]
    .filter(standing)
    .sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
}

/**
 * The turn a command belongs to, counted so that two turns running are one apart: each hero's turn, then the villain
 * phase, round after round. A command that runs on into the villain phase is the villain phase's, and the player
 * phase's closing steps are still the last hero's turn.
 */
export function turnSlotOf(before: GameState, events: readonly GameEvent[]): number {
  const seats = before.players.length;
  const villain =
    before.step.phase === "villain" ||
    events.some((event) => event.type === "stepChanged" && event.to.phase === "villain");
  const index = (id: string): number => before.players.findIndex((seat) => seat.playerId === id);
  const active = "activePlayerId" in before.step ? before.step.activePlayerId : before.firstPlayerId;
  const orderOf = (id: string): number => (index(id) - index(before.firstPlayerId) + seats) % seats;
  const closing = before.step.phase === "player" && (before.step.kind !== "turn" || before.step.ended === true);
  const turn = villain
    ? seats
    : closing
      ? Math.max(0, ...before.players.filter((seat) => !seat.eliminated).map((seat) => orderOf(seat.playerId)))
      : orderOf(active);
  return before.round * (seats + 1) + turn;
}

const TOKENS = ["you", "friend", "villain", "card", "scheme"] as const;
type Token = (typeof TOKENS)[number];

/**
 * The line for `moment`: of those that can be said (every token filled, a friend there to speak), the one said least
 * this game, ties in an order shuffled by the game's seed. So a variant comes back only after the others, and undo and
 * redo land on the same line. Null when nothing fits.
 */
export function reactionLine(
  game: GameState,
  moment: ReactionMoment,
  seed: string,
  said: readonly string[],
): (BattleLine & { readonly lineId: string }) | null {
  const alive = game.players.filter((seat) => !seat.eliminated);
  const turn = "activePlayerId" in game.step ? game.step.activePlayerId : game.firstPlayerId;
  const acting = alive.find((seat) => seat.playerId === turn) ?? alive[0];
  const hero = (moment.subject === undefined ? undefined : seatOf(game, moment.subject)) ?? acting;
  if (!hero) return null;
  const others = alive.filter((seat) => seat.playerId !== hero.playerId);
  const friend = seededPick(others, `${seed}|friend|${moment.kind}|${said.length}`);
  const villainId =
    moment.subject !== undefined && isVillainOf(game, moment.subject) ? moment.subject : game.activeVillainId;
  const villainCard = game.instances[villainId]?.cardId;
  if (!villainCard) return null;
  const villainFace = faceOf(game, villainId);

  const shared = SHARED_LINES[moment.kind];
  const own = VILLAIN_LINES[game.cardPool[villainCard as string]?.name ?? ""]?.[moment.kind];
  const lines: readonly ReactionLine[] = own ? [...own, ...shared.filter(([who]) => who !== "villain")] : shared;
  const spanish = languageNow() === "es";

  const valueOf = (who: ReactionLine[0], token: Token): string | undefined => {
    switch (token) {
      case "you":
        return printedName(game, hero.identity.cardId);
      // In a friend's own line, the friend is the one they are talking to.
      case "friend": {
        const other = who === "friend" ? hero : friend;
        return friend && other ? printedName(game, other.identity.cardId) : undefined;
      }
      case "villain":
        return villainName(game, villainCard, villainFace);
      case "card":
        return moment.cardId ? printedName(game, moment.cardId as typeof villainCard) : moment.card;
      case "scheme":
        return moment.scheme ? printedName(game, moment.scheme as typeof villainCard) : undefined;
    }
  };
  const fits = lines.filter(([who, en]) => {
    if (who === "friend" && !friend) return false;
    // The card is named whenever it may be.
    if (moment.card !== undefined && !en.includes("{card}")) return false;
    return TOKENS.every((token) => !en.includes(`{${token}}`) || !!valueOf(who, token));
  });
  if (fits.length === 0) return null;
  const times = (en: string): number => said.filter((id) => id === en).length;
  const [who, en, es] = [...fits].sort(
    (a, b) => times(a[1]) - times(b[1]) || hashOf(`${seed}|${a[1]}`) - hashOf(`${seed}|${b[1]}`),
  )[0]!;

  const speaking = who === "friend" ? friend! : hero;
  const by = who === "villain" ? villainCard : speaking.identity.cardId;
  // Spoken to by name, a Spanish name drops its article ("Hoy no, Coleccionista").
  const template = spanish
    ? es.replace(
        /, \{villain\}(?=[.?!,])/g,
        `, ${villainName(game, villainCard, villainFace).replace(/^(El|La) /, "")}`,
      )
    : en;
  const words = TOKENS.reduce((text, token) => text.replaceAll(`{${token}}`, valueOf(who, token) ?? ""), template);
  return {
    id: `reaction:${moment.kind}:${en}`,
    lineId: en,
    voice: who === "villain" ? "villain" : "you",
    speaker: {
      name: who === "villain" ? villainName(game, by, villainFace) : printedName(game, by),
      cardId: by,
    },
    face: who === "villain" ? villainFace : { kind: "hero" },
    ...(who === "villain" ? { instanceId: villainId, text: words } : heroWords(game, by, words)),
    note: null,
    citation: null,
  };
}

/** About three to four seconds, by how much there is to read. */
export function reactionReadingMs(line: Pick<BattleLine, "text" | "meaning">): number {
  return Math.min(4000, Math.max(3000, 2000 + (line.text.length + (line.meaning?.length ?? 0)) * 30));
}

/** One new command's news. */
export interface ReactionCommand {
  readonly game: string;
  /** Whether `game` names a saved or live game, whose record is worth keeping over a reload. */
  readonly keep?: boolean;
  readonly version: number;
  readonly seed: string;
  /** The state before the command, or null when this is the first one seen (a new or resumed game, a re-entry). */
  readonly before: GameState | null;
  readonly after: GameState;
  readonly events: readonly GameEvent[];
  readonly deps: EngineDeps;
}

interface Said {
  readonly slot: number;
  readonly version: number;
  readonly lineId: string;
}

interface Due {
  readonly line: BattleLine & { readonly lineId: string };
  /** The same line worded again, in the language of the moment. */
  readonly word: () => BattleLine;
  readonly moment: ReactionMoment;
  readonly slot: number;
  readonly version: number;
}

/** What a game has already had said: kept so a reload neither repeats a threshold nor starts the count over. */
export interface BanterRecord {
  readonly marks: readonly (readonly [mark: string, version: number])[];
  readonly said: readonly Said[];
}

export interface BanterMemory {
  readonly load: (game: string) => BanterRecord | null;
  readonly save: (game: string, record: BanterRecord) => void;
}

/** The line that may be up, the one waiting for a clear table, and what has been said this game. Never a queue. */
export class Reactions {
  readonly #memory: BanterMemory | null;
  #game: string | null = null;
  #keep = false;
  #version = 0;
  #marks = new Map<string, number>();
  #said: Said[] = [];
  #waiting: (Due & { waited: number }) | null = null;
  #shown: Due | null = null;
  #elapsed = 0;
  #worded: { readonly due: Due; readonly language: string; readonly line: BattleLine } | null = null;
  /** How and where the line up now is shown; gone with the line. */
  readonly place = new LinePlace();

  constructor(memory: BanterMemory | null = null) {
    this.#memory = memory;
  }

  observe(seen: ReactionCommand): void {
    if (seen.game !== this.#game) {
      this.#game = seen.game;
      this.#keep = seen.keep ?? false;
      const record = this.#keep ? this.#memory?.load(seen.game) : null;
      this.#marks = new Map(record?.marks);
      this.#said = [...(record?.said ?? [])];
      this.clear();
      this.#forgetAfter(seen.version);
    } else if (seen.version <= this.#version) {
      if (seen.version === this.#version) return;
      // Undone: what those commands set off never happened.
      this.#forgetAfter(seen.version);
      this.clear();
      this.#version = seen.version;
      this.#save();
      return;
    }
    this.#version = seen.version;
    const { before, after, events, deps } = seen;
    // Two teams share one table and not one side: who would cheer for whom is not this screen's to say.
    if (!before || after.teams) return;
    if (this.#waiting && !this.#true(after, this.#waiting, deps)) this.#waiting = null;
    if (this.#shown && !this.#true(after, this.#shown, deps)) this.dismiss();
    const marked = this.#carryMarks(before, after, events, seen.version);
    const moments = momentsOf(before, after, events, deps).filter(
      (moment) => !(moment.marks && this.#marks.has(moment.marks[0]!)),
    );
    for (const moment of moments) for (const mark of moment.marks ?? []) this.#marks.set(mark, seen.version);
    if (marked || moments.some((moment) => moment.marks)) this.#save();
    if (this.#said.length >= REACTIONS_A_GAME) return;
    const slot = turnSlotOf(before, events);
    const last = this.#said.at(-1)?.slot;
    for (const moment of moments) {
      const urgent = moment.kind === "heroQuarter" || moment.kind === "villainQuarter";
      if (last !== undefined && (slot === last || (slot === last + 1 && !urgent))) continue;
      const waiting = this.#waiting?.moment.kind;
      if (waiting && PRIORITY.indexOf(waiting) <= PRIORITY.indexOf(moment.kind)) return;
      const said = this.#said.map((entry) => entry.lineId);
      const line = reactionLine(after, moment, seen.seed, said);
      if (!line) continue;
      const word = (): BattleLine => reactionLine(after, moment, seen.seed, said) ?? line;
      this.#waiting = { line, word, moment, slot, version: seen.version, waited: 0 };
      return;
    }
  }

  #true(game: GameState, due: Due, deps: EngineDeps): boolean {
    const speaker = game.players.find((seat) => seat.identity.cardId === due.line.speaker?.cardId);
    // Several villains: the one talking may be defeated while the hero it talks about stands.
    const gone = game.villains.some((villain) => villain.instanceId === due.line.instanceId && villain.defeated);
    return !speaker?.eliminated && !gone && stillHolds(game, due.moment, deps);
  }

  /** A swap is the same villain on another card: what was said of the one is said of the other. */
  #carryMarks(before: GameState, after: GameState, events: readonly GameEvent[], version: number): boolean {
    let carried = false;
    for (const event of events) {
      if (event.type !== "villainReplaced" || event.reason !== "swap") continue;
      const stageOf = (game: GameState): number =>
        game.villains.find((villain) => villain.instanceId === event.instanceId)?.stageIndex ?? 0;
      for (const threshold of ["half", "quarter"]) {
        const from = `${threshold}:${villainForm(event.instanceId, event.fromCardId, stageOf(before))}`;
        const to = `${threshold}:${villainForm(event.instanceId, event.toCardId, stageOf(after))}`;
        if (!this.#marks.has(from) || this.#marks.has(to)) continue;
        this.#marks.set(to, version);
        carried = true;
      }
    }
    return carried;
  }

  #forgetAfter(version: number): void {
    for (const [mark, at] of this.#marks) if (at > version) this.#marks.delete(mark);
    this.#said = this.#said.filter((said) => said.version <= version);
  }

  #save(): void {
    if (this.#keep && this.#game !== null)
      this.#memory?.save(this.#game, { marks: [...this.#marks], said: this.#said });
  }

  /** True while there is anything to do on a frame. */
  get busy(): boolean {
    return this.#shown !== null || this.#waiting !== null;
  }

  /** The line up now, for `game` alone, in the app language. */
  lineFor(game: string | null): BattleLine | null {
    const due = game === this.#game ? this.#shown : null;
    if (!due) return null;
    const language = wordingLanguage();
    if (this.#worded?.due !== due || this.#worded.language !== language)
      this.#worded = { due, language, line: due.word() };
    return this.#worded.line;
  }

  get elapsed(): number {
    return this.#elapsed;
  }

  /**
   * One frame. `taken`: something else is up or due, so a waiting line waits and a shown one leaves. `later`: the
   * command is still being told on screen (the villain phase replay), so the wait does not count yet.
   */
  tick(deltaMs: number, table: { readonly taken: boolean; readonly later: boolean }): void {
    const step = Math.min(deltaMs, MAX_STEP_MS);
    if (this.#waiting) {
      if (!table.taken) {
        const { waited: _, ...due } = this.#waiting;
        this.#waiting = null;
        this.dismiss();
        this.#shown = due;
        this.#said.push({ slot: due.slot, version: due.version, lineId: due.line.lineId });
        this.#save();
      } else if (!table.later) {
        this.#waiting.waited += step;
        if (this.#waiting.waited >= REACTION_GRACE_MS) this.#waiting = null;
      }
      return;
    }
    if (!this.#shown) return;
    if (table.taken) return this.dismiss();
    this.#elapsed += step;
    if (this.#elapsed >= reactionReadingMs(this.#shown.line)) this.dismiss();
  }

  dismiss(): void {
    this.#shown = null;
    this.#worded = null;
    this.place.reset();
    this.#elapsed = 0;
  }

  /** Banter turned off, or a game left behind: nothing up, nothing waiting. */
  clear(): void {
    this.#waiting = null;
    this.dismiss();
  }
}
