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
 *  - the villain or a hero is stunned, confused or made tough, or gets a card attached to them.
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
import { SHARED_LINES, VILLAIN_LINES, type ReactionKind, type ReactionLine } from "./battle-reaction-lines.js";
import { heroWords, printedName, type BattleLine } from "./battle-story-model.js";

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
  /** The scheme it is about, by card id. */
  readonly scheme?: string | undefined;
  /** A threshold crossed: these are told once a game. */
  readonly marks?: readonly string[];
}

const seatOf = (game: GameState, id: InstanceId) => game.players.find((seat) => seat.identity.instanceId === id);
const isVillainOf = (game: GameState, id: InstanceId) => game.villains.some((villain) => villain.instanceId === id);

/** The card's name in the app language, only for a card the table can see the face of. */
function seenName(game: GameState, id: InstanceId | undefined): string | undefined {
  const card = id === undefined ? undefined : game.instances[id];
  if (!card || !card.faceup || card.facedownAs) return undefined;
  return printedName(game, card.cardId) || undefined;
}

/** Hit points left as a share of the maximum; null with no finite maximum. */
function share(game: GameState, id: InstanceId, deps: EngineDeps): number | null {
  const max = maxHitPoints(game, id, deps);
  const card = game.instances[id];
  if (!card || max === undefined || !Number.isFinite(max) || max <= 0) return null;
  return (max - card.damage) / max;
}

function hitMoments(before: GameState, after: GameState, deps: EngineDeps): ReactionMoment[] {
  const found: ReactionMoment[] = [];
  const hit = (side: "hero" | "villain", id: InstanceId, form: string, fresh: boolean): void => {
    const now = after.instances[id];
    const was = before.instances[id];
    if (!now || !(now.damage > (fresh ? 0 : (was?.damage ?? 0)))) return;
    const to = share(after, id, deps);
    // A new villain stage starts from full, whatever the one before it had taken.
    const from = fresh ? 1 : share(before, id, deps);
    if (to === null || from === null || to <= 0) return;
    const half = `half:${form}`;
    if (to < 0.25 && from >= 0.25) {
      found.push({ kind: `${side}Quarter`, subject: id, marks: [`quarter:${form}`, half] });
    } else if (to < 0.5 && from >= 0.5) {
      found.push({ kind: `${side}Half`, subject: id, marks: [half] });
    }
  };
  for (const seat of after.players) {
    if (!seat.eliminated) hit("hero", seat.identity.instanceId, seat.identity.instanceId, false);
  }
  for (const villain of after.villains) {
    if (villain.defeated) continue;
    const was = before.villains.find((other) => other.instanceId === villain.instanceId);
    const fresh = !was || was.stageIndex !== villain.stageIndex || was.cardId !== villain.cardId;
    hit("villain", villain.instanceId, `${villain.instanceId}:${villain.cardId}:${villain.stageIndex}`, fresh);
  }
  return found;
}

/** Whether the next villain phase's own step one would be enough to complete this main scheme. */
function atEdge(game: GameState, id: InstanceId, deps: EngineDeps): boolean {
  const scheme = mainSchemeStateOf(game, id);
  const card = game.instances[id];
  if (!scheme || !card) return false;
  const target = mainSchemeValue(game, "targetThreat", deps, scheme);
  const left = target - card.threat;
  return target > 0 && left > 0 && left <= Math.max(1, stepOneThreatOf(game, deps, id)?.total ?? 0);
}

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
      found.push({ kind: "sideCleared", scheme: event.cardId });
    }
  }
  for (const [id, amount] of removed) {
    const held = before.instances[id]?.threat ?? 0;
    if (!cleared.has(id) && amount >= BIG_THWART && amount * 2 >= held) {
      found.push({ kind: "bigThwart", scheme: after.instances[id]?.cardId });
    }
  }
  for (const id of schemesInPlay(after)) {
    const scheme = mainSchemeStateOf(after, id);
    if (!scheme || after.instances[id]?.threat === before.instances[id]?.threat) continue;
    // Moving on to another stage is its own event on the table, not a line.
    if (mainSchemeStateOf(before, id)?.stageIndex !== scheme.stageIndex) continue;
    const was = atEdge(before, id, deps);
    const is = atEdge(after, id, deps);
    if (is && !was) found.push({ kind: "mainEdge" });
    else if (was && !is && removed.has(id)) found.push({ kind: "mainSaved" });
  }
  return found;
}

const STATUS_KIND = { stunned: "Stunned", confused: "Confused", tough: "Tough" } as const;

function cardMoments(after: GameState, events: readonly GameEvent[]): ReactionMoment[] {
  const found: ReactionMoment[] = [];
  for (const event of events) {
    if (event.type === "statusGiven") {
      // A status a rule keeps handing back would be remarked on for ever.
      if (event.reason === "constant") continue;
      const hero = seatOf(after, event.instanceId);
      if (!hero && !isVillainOf(after, event.instanceId)) continue;
      const source = event.sourceInstanceId === event.instanceId ? undefined : event.sourceInstanceId;
      found.push({
        kind: `${hero ? "hero" : "villain"}${STATUS_KIND[event.status]}`,
        subject: event.instanceId,
        card: seenName(after, source),
      });
    } else if (event.type === "cardMoved" && event.to.kind === "attachment") {
      const host = event.to.hostInstanceId;
      const hero = seatOf(after, host);
      if (!hero && !isVillainOf(after, host)) continue;
      const attached = after.instances[event.instanceId];
      // Still there once the command is over; a player's own upgrade on their hero is no news to anyone.
      if (!attached || attached.attachedTo !== host || (hero && attached.ownerId !== null)) continue;
      const card = seenName(after, event.instanceId);
      if (card) found.push({ kind: `${hero ? "hero" : "villain"}Attached`, subject: host, card });
    }
  }
  return found;
}

/** Everything in one command worth a remark, most important first. */
export function momentsOf(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  deps: EngineDeps,
): ReactionMoment[] {
  // Setup is the battle opening; the end is the Game Over screen's.
  if (after.outcome || before.step.phase === "setup") return [];
  const standing = ({ subject }: ReactionMoment): boolean => {
    if (subject === undefined) return true;
    if (seatOf(after, subject)?.eliminated) return false;
    return !after.villains.some((villain) => villain.instanceId === subject && villain.defeated);
  };
  return [
    ...hitMoments(before, after, deps),
    ...thwartMoments(before, after, events, deps),
    ...cardMoments(after, events),
  ]
    .filter(standing)
    .sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
}

/**
 * The turn a command belongs to, counted so that two turns running are one apart: each hero's turn, then the villain
 * phase, round after round. A command that runs on into the villain phase is the villain phase's.
 */
export function turnSlotOf(before: GameState, events: readonly GameEvent[]): number {
  const seats = before.players.length;
  const villain =
    before.step.phase === "villain" ||
    events.some((event) => event.type === "stepChanged" && event.to.phase === "villain");
  const index = (id: string): number => before.players.findIndex((seat) => seat.playerId === id);
  const active = "activePlayerId" in before.step ? before.step.activePlayerId : before.firstPlayerId;
  const turn = villain ? seats : (index(active) - index(before.firstPlayerId) + seats) % seats;
  return before.round * (seats + 1) + turn;
}

/** A small stable hash (FNV-1a): the same game and line always sort the same way. */
function hashOf(words: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words.charCodeAt(i), 0x01000193);
  return hash >>> 0;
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
  const friend = alive.find((seat) => seat.playerId !== hero.playerId);
  const villainId =
    moment.subject !== undefined && isVillainOf(game, moment.subject) ? moment.subject : game.activeVillainId;
  const villainCard = game.instances[villainId]?.cardId;
  if (!villainCard) return null;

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
        return printedName(game, villainCard);
      case "card":
        return moment.card;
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
  const words = TOKENS.reduce(
    (text, token) => text.replaceAll(`{${token}}`, valueOf(who, token) ?? ""),
    spanish ? es : en,
  );
  return {
    id: `reaction:${moment.kind}:${en}`,
    lineId: en,
    voice: who === "villain" ? "villain" : "you",
    speaker: { name: printedName(game, by), cardId: by },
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
  readonly kind: ReactionKind;
  readonly slot: number;
  readonly version: number;
}

/** The line that may be up, the one waiting for a clear table, and what has been said this game. Never a queue. */
export class Reactions {
  #game: string | null = null;
  #version = 0;
  #marks = new Map<string, number>();
  #said: Said[] = [];
  #waiting: (Due & { waited: number }) | null = null;
  #shown: Due | null = null;
  #elapsed = 0;
  #opened = false;

  observe(seen: ReactionCommand): void {
    if (seen.game !== this.#game) {
      this.#game = seen.game;
      this.#marks = new Map();
      this.#said = [];
      this.clear();
    } else if (seen.version <= this.#version) {
      if (seen.version === this.#version) return;
      // Undone: what those commands set off never happened.
      for (const [mark, at] of this.#marks) if (at > seen.version) this.#marks.delete(mark);
      this.#said = this.#said.filter((said) => said.version <= seen.version);
      this.clear();
      this.#version = seen.version;
      return;
    }
    this.#version = seen.version;
    const { before, after, events } = seen;
    // Two teams share one table and not one side: who would cheer for whom is not this screen's to say.
    if (!before || after.teams) return;
    const moments = momentsOf(before, after, events, seen.deps).filter(
      (moment) => !(moment.marks && this.#marks.has(moment.marks[0]!)),
    );
    for (const moment of moments) for (const mark of moment.marks ?? []) this.#marks.set(mark, seen.version);
    if (this.#said.length >= REACTIONS_A_GAME) return;
    const slot = turnSlotOf(before, events);
    const last = this.#said.at(-1)?.slot;
    for (const moment of moments) {
      const urgent = moment.kind === "heroQuarter" || moment.kind === "villainQuarter";
      if (last !== undefined && (slot === last || (slot === last + 1 && !urgent))) continue;
      if (this.#waiting && PRIORITY.indexOf(this.#waiting.kind) <= PRIORITY.indexOf(moment.kind)) return;
      const said = this.#said.map((entry) => entry.lineId);
      const line = reactionLine(after, moment, seen.seed, said);
      if (!line) continue;
      this.#waiting = { line, kind: moment.kind, slot, version: seen.version, waited: 0 };
      return;
    }
  }

  /** True while there is anything to do on a frame. */
  get busy(): boolean {
    return this.#shown !== null || this.#waiting !== null;
  }

  /** The line up now, for `game` alone. */
  lineFor(game: string | null): BattleLine | null {
    return game === this.#game ? (this.#shown?.line ?? null) : null;
  }

  get elapsed(): number {
    return this.#elapsed;
  }

  get opened(): boolean {
    return this.#opened;
  }

  /** A strip pressed: the whole line, for a reading time of its own. It still leaves by itself. */
  open(): void {
    if (!this.#shown) return;
    this.#opened = true;
    this.#elapsed = 0;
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
        this.#shown = due;
        this.#elapsed = 0;
        this.#opened = false;
        this.#said.push({ slot: due.slot, version: due.version, lineId: due.line.lineId });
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
    this.#opened = false;
    this.#elapsed = 0;
  }

  /** Banter turned off, or a game left behind: nothing up, nothing waiting. */
  clear(): void {
    this.#waiting = null;
    this.dismiss();
  }
}
