/**
 * Which story lines a battle tells (#1681, `campaign/battle/`): matches each command's events against the issue's beats,
 * and words them for the heroes in this game. What has been told is read off the game's own log (`storyLogOf`), so a
 * reload, a late join and a catch-up of several commands all agree on it. Pure, and never an input to the game.
 */
import type { CardId } from "@mc/content";
import {
  isPlayerCardType,
  maxHitPoints,
  type CampaignLogView,
  type GameEvent,
  type GameState,
  type InstanceId,
  type LogValue,
  type PlayerId,
} from "@mc/engine";
import { battleStoryFor } from "../campaign/battle/index.js";
import { artLanguageNow, printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import { citationIn } from "../campaign/briefing-text.js";
import type { BattleBeat, BattleMoment, BattleVoice, LogCondition } from "../campaign/battle/battle-story.js";
import { gameDeps } from "../content/game-deps.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import { languageNow, t } from "../i18n/translate.js";
import { faceOf } from "./board-model.js";
import { localizedFaceOf } from "./card-text.js";
import { hashOf, seededPick } from "./seeded-pick.js";
import type { CampaignBeatConfig } from "./campaign-beat-model.js";

export interface BattleLine {
  readonly id: string;
  readonly voice: BattleVoice;
  /** Who is speaking, for the bubble's name and portrait: a hero's identity card, the villain's card, or null. */
  readonly speaker: { readonly name: string; readonly cardId: CardId } | null;
  readonly text: string;
  /** Under a line its speaker cannot say in words: what Groot means by it. */
  readonly meaning?: string;
  /** The villain speaking, where the game has more than one. */
  readonly instanceId?: InstanceId;
  /** The speaker's face as it was when they spoke; a hero is shown as the hero. */
  readonly face?: CardFace;
  readonly note: string | null;
  readonly citation: string | null;
}

/** Which of the two faces on the table says `line`, or null for anyone else: a teammate, or another villain. */
export function talkSideOf(line: BattleLine, game: GameState, seatId: string | null): "hero" | "villain" | null {
  const { speaker } = line;
  if (!speaker) return null;
  if (line.instanceId) return line.instanceId === game.activeVillainId ? "villain" : null;
  const own = game.players.find((seat) => seat.playerId === seatId)?.identity.cardId;
  if (speaker.cardId === own) return "hero";
  const villain = game.villains.find((each) => each.instanceId === game.activeVillainId);
  return speaker.cardId === villain?.cardId ? "villain" : null;
}

/** Who a beat is about and who says it, fixed when it is set off. Card ids, so it can be worded in any language. */
export interface BeatCast {
  readonly you: CardId;
  readonly first: CardId;
  /** Another hero still in the game; absent for a hero alone. */
  readonly friend?: CardId;
  readonly holder: CardId;
  readonly villain?: { readonly instanceId: InstanceId; readonly cardId: CardId; readonly face: CardFace };
}

/** The campaign's issue, and the game's seed, which settles who `{friend}` is. */
export type StoryConfig = CampaignBeatConfig & { readonly seed?: number | string };

export interface ToldBeat {
  readonly id: string;
  /** The command count that set it off (0 for the opening and setup), so an undo can take it back. */
  readonly at: number;
  readonly beat: BattleBeat;
  readonly cast: BeatCast;
}

/** The game's events by command: entry 0 is setup, entry n is the nth command's. */
export interface StoryLog {
  readonly entries: readonly (readonly GameEvent[])[];
  /**
   * False for a game held without its command trail (a watched one). Its past is then in the last entry only right after a
   * seek; once a step is played, what came before is not here.
   */
  readonly whole: boolean;
}

/** What the store holds of a game's past. */
export interface StoryLogSource {
  readonly version: number;
  readonly creationEvents: readonly GameEvent[] | null;
  readonly commandTrail: readonly { readonly events: readonly GameEvent[] }[];
  readonly lastEvents: readonly GameEvent[];
  readonly resumedHistory: readonly GameEvent[];
}

export function storyLogOf(state: StoryLogSource): StoryLog {
  const { version, commandTrail, lastEvents } = state;
  const setup = state.creationEvents ?? (version === 0 ? lastEvents : []);
  if (version === 0) return { entries: [setup], whole: true };
  // This device's own command joins the trail a beat after its state lands (`SessionStore.dispatch`).
  const whole = commandTrail.length >= version - 1;
  const past = whole
    ? commandTrail.slice(0, version).map((entry) => entry.events)
    : Array.from({ length: version - 1 }, (): readonly GameEvent[] => []);
  if (past.length < version) past.push(whole ? lastEvents : [...state.resumedHistory, ...lastEvents]);
  return { entries: [setup, ...past], whole };
}

const fingerprints = new WeakMap<readonly GameEvent[], number>();

/**
 * A fingerprint of each entry's content, which tells a log that grew from one that was replaced: a reload or a room's
 * snapshot brings the same commands in new arrays. Null with no command trail: its entries stand for nothing.
 */
export function logMarks(log: StoryLog): readonly number[] | null {
  if (!log.whole) return null;
  return log.entries.map((events) => {
    let mark = fingerprints.get(events);
    if (mark === undefined) fingerprints.set(events, (mark = hashOf(JSON.stringify(events))));
    return mark;
  });
}

const leavesSetup = (event: GameEvent): boolean =>
  event.type === "stepChanged" && event.from.phase === "setup" && event.to.phase !== "setup";

/**
 * Whether what the battle has said so far has not been read: nothing has been played past setup. A guest (`guest`)
 * joins after the host has started, so for them the whole of round 1 is; reloading the page in round 1 tells it again.
 */
export function storyUnread(log: StoryLog, game: GameState, guest = false): boolean {
  if (guest && game.round <= 1) return true;
  const end = log.whole ? log.entries.findIndex((events) => events.some(leavesSetup)) : -1;
  if (end >= 0) return log.entries.length - 1 <= end;
  return log.entries.length === 1 || game.step.phase === "setup";
}

/** The step the game stood in once entry `at` was applied: where the next step change left from. */
function stepAfter(log: StoryLog, at: number, game: GameState): GameState["step"] {
  for (let next = at + 1; next < log.entries.length; next++) {
    const change = log.entries[next]!.find((event) => event.type === "stepChanged");
    if (change) return change.from;
  }
  return game.step;
}

/**
 * A battle opens with at most this many `opening` lines, the first listed: any more keep a player from the table. A
 * stage revealed during setup (Mansion Attack's first room, Mister Sinister's first power) still tells its own line
 * after them.
 */
const OPENING_LINES = 2;

/**
 * What the log's entries from `from` on set off, in order, leaving out the beats in `told`: each beat once. The opening
 * comes with entry 0. Every beat is cast from `game` as it is now, so an older entry's speaker can have changed since.
 */
export function beatsTold(
  log: StoryLog,
  game: GameState,
  config: StoryConfig | null,
  from = 0,
  told: ReadonlySet<string> = new Set(),
): ToldBeat[] {
  const campaign = config?.campaign;
  if (!campaign) return [];
  const beats = battleStoryFor(campaign.campaignId, campaign.nodeId);
  if (beats.length === 0) return [];
  const found: ToldBeat[] = [];
  const seen = new Set(told);
  const tell = (beat: BattleBeat, at: number, events: readonly GameEvent[], step: GameState["step"]): void => {
    seen.add(beat.id);
    const pick = `${config.seed ?? ""}|${beat.id}`;
    found.push({ id: beat.id, at, beat, cast: castOf(beat, game, events, step, pick) });
  };
  for (let at = from; at < log.entries.length; at++) {
    if (at === 0) {
      const opening = beats.filter((beat) => beat.on.kind === "opening" && holds(beat, game));
      for (const beat of opening.slice(0, OPENING_LINES))
        if (!seen.has(beat.id)) tell(beat, 0, [], stepAfter(log, 0, game));
    }
    const events = log.entries[at]!;
    // The Aftermath speaks once the game is over.
    if (events.length === 0 || events.some((event) => event.type === "gameEnded")) continue;
    const step = stepAfter(log, at, game);
    // As things happened, not as the beats are written; beats set off by one event keep the order written.
    beats
      .filter((beat) => !seen.has(beat.id) && holds(beat, game))
      .flatMap((beat) => {
        const event = setBy(beat.on, events, game, step);
        return event ? [{ beat, index: events.indexOf(event) }] : [];
      })
      .sort((one, other) => one.index - other.index)
      .forEach(({ beat }, _, setOff) => {
        // Asked as each is told: an earlier one of the same command can be the one it stands aside for.
        if (beat.unless && seen.has(beat.unless)) return;
        if (setOff.some((other) => beat.notWith?.includes(other.beat.id))) return;
        tell(beat, at, events, step);
      });
  }
  return found;
}

/** The lines the battle opens with. */
export function battleOpening(game: GameState, config: StoryConfig | null): BattleLine[] {
  return beatsTold({ entries: [[]], whole: true }, game, config).map((told) => wordBeat(told, game));
}

/** The lines `events` (one command's, the latest) set off, leaving out those in `told`. */
export function battleLinesFor(
  events: readonly GameEvent[],
  game: GameState,
  config: StoryConfig | null,
  told: ReadonlySet<string>,
): BattleLine[] {
  return beatsTold({ entries: [[], events], whole: true }, game, config, 1, told).map((beat) => wordBeat(beat, game));
}

/** The event of one command that sets `on` off, if any. */
function setBy(
  on: BattleMoment,
  events: readonly GameEvent[],
  game: GameState,
  step: GameState["step"],
): GameEvent | undefined {
  // Setup deals cards into The Collection too (and in Expert, a card given up after mulligans): a capture is one in play.
  // A marked Stop the Presses! takes stamina off its supports there (MC60 p. 21): a counter spent is one in play too.
  const counted = on.kind === "playerCardTaken" || on.kind === "counterRemoved" ? duringPlay(events, step) : events;
  return counted.find((event) => sets(on, event, game, events));
}

/** `events` from the end of setup on; none of them while setup is still going (`step` is where they left the game). */
function duringPlay(events: readonly GameEvent[], step: GameState["step"]): readonly GameEvent[] {
  const end = events.findIndex(leavesSetup);
  if (end >= 0) return events.slice(end + 1);
  return step.phase === "setup" ? [] : events;
}

function sets(on: BattleMoment, event: GameEvent, game: GameState, events: readonly GameEvent[]): boolean {
  switch (on.kind) {
    case "opening":
      return false;
    case "defeated":
      return (
        (event.type === "schemeDefeated" || event.type === "characterDefeated") && on.cardIds.includes(event.cardId)
      );
    case "mainSchemeStage":
      return event.type === "mainSchemeAdvanced" && event.stageIndex + 1 === on.stage;
    case "villainSide":
      return event.type === "villainFlipped" && event.to === on.side;
    case "turnedOver":
      return event.type === "cardFlipped" && event.flipped && game.instances[event.instanceId]?.cardId === on.cardId;
    case "becameCard":
      return (
        (event.type === "cardFlippedToOtherFace" || event.type === "mainSchemeFlippedToOtherFace") &&
        on.cardIds.includes(event.to) &&
        !recordedOn(event.to, game)
      );
    case "villainReset": {
      if (event.type !== "triggerEvent" || event.event.kind !== "characterDefeated") return false;
      const { instanceId } = event.event;
      if (!isVillain(game, instanceId)) return false;
      if (event.phase === "cancelled") return true;
      // From where the defeat began, when it is all in this command: what the reset then does (a lock off) comes after.
      const later = events.slice(events.indexOf(event) + 1);
      return later.some(
        (other) =>
          other.type === "triggerEvent" &&
          other.phase === "cancelled" &&
          other.event.kind === "characterDefeated" &&
          other.event.instanceId === instanceId,
      );
    }
    case "villainHeldAtZero":
      return (
        ((event.type === "damageDealt" || event.type === "damagePlaced") && atZero(game, event.targetInstanceId)) ||
        (event.type === "damageBeyondZeroLost" && isVillain(game, event.instanceId))
      );
    case "villainHealsItself":
      return (
        event.type === "triggerEvent" &&
        event.phase === "initiated" &&
        event.event.kind === "healDamage" &&
        event.event.targetInstanceId === event.event.sourceInstanceId &&
        isVillain(game, event.event.targetInstanceId)
      );
    case "keptOut":
      return (
        event.type === "uniqueEntryBlocked" &&
        on.cardIds.includes(event.cardId) &&
        game.players.some((seat) => seat.identity.instanceId === event.matchedInstanceId)
      );
    case "villainReplaced":
      return event.type === "villainReplaced" && event.reason === "advance";
    case "playerCardTaken": {
      if (event.type !== "cardMoved" || event.to.kind !== "scenarioArea" || event.to.name !== on.area) return false;
      const card = game.cardPool[event.cardId as string];
      return !!game.instances[event.instanceId]?.ownerId && !!card && isPlayerCardType(card);
    }
    case "attached": {
      if (event.type !== "cardMoved" || event.to.kind !== "attachment" || !isOneOf(on.cardId, event.cardId))
        return false;
      const host = event.to.hostInstanceId;
      // Still there once the command is over: Ronan's setup puts the Stone on him and then on the first player.
      const later = events.slice(events.indexOf(event) + 1);
      if (later.some((other) => other.type === "cardMoved" && other.instanceId === event.instanceId)) return false;
      return on.to === "villain"
        ? game.villains.some((villain) => villain.instanceId === host)
        : game.players.some((seat) => seat.identity.instanceId === host);
    }
    case "counterRemoved":
      return (
        event.type === "counterRemoved" &&
        event.counterType === on.counter &&
        isOneOf(on.cardId, game.instances[event.instanceId]?.cardId)
      );
    case "abilityResolved":
      return event.type === "abilityResolved" && isOneOf(on.abilityId, event.abilityId);
  }
}

const isVillain = (game: GameState, id: InstanceId): boolean =>
  game.villains.some((villain) => villain.instanceId === id);

/**
 * A villain still in play with as much damage as it has hit points now. The log does not say what a hit left it with, so
 * after a reload an older hit on a villain healed since is not known, and its beat can come once more.
 */
function atZero(game: GameState, id: InstanceId): boolean {
  const max = isVillain(game, id) ? maxHitPoints(game, id, gameDeps()) : undefined;
  return max !== undefined && game.instances[id]!.damage >= max;
}

/** Whether the campaign log this game was composed with had recorded a card on this side. */
const recordedOn = (face: string, game: GameState): boolean =>
  Object.values(game.campaign?.log.shared ?? {}).some(
    (value) => value.kind === "cardState" && Object.values(value.cards).some((card) => card.face === face),
  );

const isOneOf = (wanted: string | readonly string[], id: string | undefined): boolean =>
  id !== undefined && [wanted].flat().includes(id);

/** The log this game was composed with, so a retried or resumed issue remembers the same past. */
function holds(beat: BattleBeat, game: GameState): boolean {
  if (beat.villain !== undefined) {
    const villain = game.cardPool[game.instances[game.activeVillainId]?.cardId as string];
    if (villain?.type !== "villain" || !villain.encounterSetIds.some((set) => set === beat.villain)) return false;
  }
  // Who the battle started with: a hero eliminated since was still here when it opened.
  const plays = (hero: string) =>
    game.players.some((seat) => !seat.sittingOut && nameOf(game, seat.identity.cardId) === hero);
  if (beat.unlessHero && plays(beat.unlessHero)) return false;
  if (beat.onlyHero && !plays(beat.onlyHero)) return false;
  const log = game.campaign?.log;
  return conditionsOf(beat.when).every((when) => logConditionHolds(when, log?.shared ?? {}, log?.perSeat));
}

/** A gate's conditions as a list: none, the one, or all of them. */
export const conditionsOf = (when: BattleBeat["when"]): readonly LogCondition[] =>
  when === undefined ? [] : "flag" in when ? [when] : when;

/**
 * Whether a `when` holds in a campaign log's fields; "What's different in this mission" asks the same way, of the
 * shared fields alone. What a field holds is the table's own, or for one kept per hero, all the heroes' together
 * (where `perSeat` is given).
 */
export function logConditionHolds(
  { flag, is, atLeast = 1, equals }: LogCondition,
  shared: Readonly<Record<string, LogValue>>,
  perSeat: CampaignLogView["perSeat"] = [],
): boolean {
  const held = [shared[flag], ...perSeat.map((seat) => seat.fields[flag])];
  return held.reduce((sum, value) => sum + countOf(value, equals), 0) >= atLeast === is;
}

const nameOf = (game: GameState, id: CardId): string | undefined => game.cardPool[id as string]?.name;

function countOf(value: LogValue | undefined, equals?: string): number {
  switch (value?.kind) {
    case "flag":
      return value.value ? 1 : 0;
    case "number":
      return value.value;
    case "cardList":
      return value.cardIds.length;
    case "cardRef":
      return value.cardId ? 1 : 0;
    case "choice":
      return equals !== undefined && value.option === equals ? 1 : 0;
    default:
      return 0;
  }
}

/** The identity card of the hero a beat's `{holder}` names, or undefined. */
function holderOf(
  beat: BattleBeat,
  game: GameState,
  events: readonly GameEvent[],
  step: GameState["step"],
): CardId | undefined {
  if (beat.on.kind === "playerCardTaken") {
    const taken = setBy(beat.on, events, game, step);
    const owner = taken?.type === "cardMoved" ? game.instances[taken.instanceId]?.ownerId : undefined;
    return game.players.find((seat) => seat.playerId === owner)?.identity.cardId;
  }
  if (beat.on.kind === "attached") {
    const taken = setBy(beat.on, events, game, step);
    const host = taken?.type === "cardMoved" && taken.to.kind === "attachment" ? taken.to.hostInstanceId : undefined;
    return game.players.find((seat) => seat.identity.instanceId === host)?.identity.cardId;
  }
  const [when] = conditionsOf(beat.when);
  const value = when ? game.campaign?.log.shared[when.flag] : undefined;
  return value?.kind === "cardRef" && value.cardId ? value.cardId : undefined;
}

/** The active villain: its card, and the face it shows. */
function villainNow(game: GameState): BeatCast["villain"] {
  const instanceId = game.activeVillainId;
  const cardId = game.instances[instanceId]?.cardId;
  return cardId ? { instanceId, cardId, face: faceOf(game, instanceId) } : undefined;
}

function castOf(
  beat: BattleBeat,
  game: GameState,
  events: readonly GameEvent[],
  step: GameState["step"],
  pick: string,
): BeatCast {
  const you = speakingSeat(game, step);
  const first = game.players.find((seat) => seat.playerId === game.firstPlayerId) ?? you;
  const others = game.players.filter((seat) => seat.playerId !== you.playerId && !seat.eliminated);
  const friend = seededPick(others, pick);
  const villain = beat.voice === "villain" ? villainNow(game) : undefined;
  return {
    you: you.identity.cardId,
    first: first.identity.cardId,
    ...(friend ? { friend: friend.identity.cardId } : {}),
    holder: holderOf(beat, game, events, step) ?? you.identity.cardId,
    ...(villain ? { villain } : {}),
  };
}

/** A beat in the words of the app language now. */
export function wordBeat({ beat, cast }: ToldBeat, game: GameState): BattleLine {
  const named = (words: string): string =>
    comicTextIn(words)
      .replaceAll("{you}", printedName(game, cast.you))
      .replaceAll("{first}", printedName(game, cast.first))
      .replaceAll("{friend}", cast.friend ? printedName(game, cast.friend) : "")
      .replaceAll("{holder}", printedName(game, cast.holder));
  const text = named(cast.friend || !beat.solo ? beat.text : beat.solo);
  const by = beat.voice === "you" ? cast.you : beat.voice === "villain" ? cast.villain?.cardId : undefined;
  return {
    id: beat.id,
    voice: beat.voice,
    speaker:
      by === undefined
        ? null
        : {
            name: beat.voice === "villain" ? villainName(game, by, cast.villain!.face) : printedName(game, by),
            cardId: by,
          },
    ...(beat.voice === "villain" && cast.villain
      ? { instanceId: cast.villain.instanceId, face: cast.villain.face }
      : { face: { kind: "hero" } as const }),
    ...(beat.voice === "you" ? heroWords(game, cast.you, text) : { text }),
    note: beat.note ? named(beat.note) : null,
    citation: beat.citation ? citationIn(beat.citation, artLanguageNow()) : null,
  };
}

/** The language a worded line reads in, to tell when it has to be worded again. */
export const wordingLanguage = (): string => `${languageNow()}/${artLanguageNow()}`;

/** What a hero's bubble says for `words`: Groot only ever says the one thing, and the words are what he means. */
export function heroWords(game: GameState, id: CardId, words: string): { text: string; meaning?: string } {
  return game.cardPool[id as string]?.name === "Groot" ? { text: t("story.groot"), meaning: words } : { text: words };
}

/** The card's printed name in the app language: a hero is named as the hero, whatever form they are in. */
export function printedName(game: GameState, id: CardId): string {
  return localizedFaceOf(id as string, languageNow())?.n ?? game.cardPool[id as string]?.name ?? "";
}

/** A villain's name on the side they show: Typhoid Mary and Bloody Mary are one card. */
export function villainName(game: GameState, id: CardId, face: CardFace): string {
  const card = game.cardPool[id as string];
  if (card?.type !== "villain" || face.kind !== "villainStage") return printedName(game, id);
  const side = card.sides[face.sideIndex]?.name ?? card.name;
  const local = localizedFaceOf(printedFaceCodeOf(card, face), languageNow())?.n;
  return local ?? (side === card.name ? printedName(game, id) : side);
}

/** Whoever's turn it is, else the first player, else anyone still in the game. */
function speakingSeat(game: GameState, step: GameState["step"]): GameState["players"][number] {
  const turn: PlayerId = "activePlayerId" in step ? step.activePlayerId : game.firstPlayerId;
  const alive = game.players.filter((seat) => !seat.eliminated);
  return (
    alive.find((seat) => seat.playerId === turn) ??
    alive.find((seat) => seat.playerId === game.firstPlayerId) ??
    alive[0] ??
    game.players[0]!
  );
}
