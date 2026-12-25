/**
 * Which story lines a battle tells right now (#1681, `campaign/battle/`): matches the events of the command just applied
 * against the issue's beats and words them for the heroes in this game. Pure, and never an input to the game.
 */
import type { CardId } from "@mc/content";
import {
  isPlayerCardType,
  type GameEvent,
  type GameState,
  type InstanceId,
  type LogValue,
  type PlayerId,
} from "@mc/engine";
import { battleStoryFor } from "../campaign/battle/index.js";
import type { BattleBeat, BattleMoment, BattleVoice } from "../campaign/battle/battle-story.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import { languageNow, t } from "../i18n/translate.js";
import { localizedFaceOf } from "./card-text.js";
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
  readonly note: string | null;
  readonly citation: string | null;
}

/** At most this many lines after one command: a long resolution is not a monologue. */
const MOST_AT_ONCE = 2;

/** The lines the battle opens with. The caller asks once, at the start of a new game. */
export function battleOpening(game: GameState, config: CampaignBeatConfig | null): BattleLine[] {
  return linesOf(game, config, new Set(), ({ on }) => on.kind === "opening", []);
}

/** The lines `events` (one command's) set off, leaving out those in `told`. */
export function battleLinesFor(
  events: readonly GameEvent[],
  game: GameState,
  config: CampaignBeatConfig | null,
  told: ReadonlySet<string>,
): BattleLine[] {
  // The Aftermath speaks once the game is over.
  if (events.some((event) => event.type === "gameEnded")) return [];
  return linesOf(game, config, told, (beat) => setBy(beat.on, events, game) !== undefined, events);
}

/** The event of one command that sets `on` off, if any. */
function setBy(on: BattleMoment, events: readonly GameEvent[], game: GameState): GameEvent | undefined {
  // Setup deals cards into The Collection too (and in Expert, a card given up after mulligans): a capture is one in play.
  const counted = on.kind === "playerCardTaken" ? duringPlay(events, game) : events;
  return counted.find((event) => sets(on, event, game));
}

/** `events` from the end of setup on; none of them while setup is still going. */
function duringPlay(events: readonly GameEvent[], game: GameState): readonly GameEvent[] {
  const end = events.findIndex(
    (event) => event.type === "stepChanged" && event.from.phase === "setup" && event.to.phase !== "setup",
  );
  if (end >= 0) return events.slice(end + 1);
  return game.step.phase === "setup" ? [] : events;
}

function linesOf(
  game: GameState,
  config: CampaignBeatConfig | null,
  told: ReadonlySet<string>,
  due: (beat: BattleBeat) => boolean,
  events: readonly GameEvent[],
): BattleLine[] {
  const campaign = config?.campaign;
  if (!campaign) return [];
  return battleStoryFor(campaign.campaignId, campaign.nodeId)
    .filter((beat) => !told.has(beat.id) && due(beat) && holds(beat, game))
    .slice(0, MOST_AT_ONCE)
    .map((beat) => worded(beat, game, events));
}

function sets(on: BattleMoment, event: GameEvent, game: GameState): boolean {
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
    case "villainReplaced":
      return event.type === "villainReplaced" && event.reason === "advance";
    case "playerCardTaken": {
      if (event.type !== "cardMoved" || event.to.kind !== "scenarioArea" || event.to.name !== on.area) return false;
      const card = game.cardPool[event.cardId as string];
      return !!game.instances[event.instanceId]?.ownerId && !!card && isPlayerCardType(card);
    }
    case "attached": {
      if (event.type !== "cardMoved" || event.to.kind !== "attachment" || event.cardId !== on.cardId) return false;
      const host = event.to.hostInstanceId;
      // Still there once the command is over: Ronan's setup puts the Stone on him and then on the first player.
      if (game.instances[event.instanceId]?.attachedTo !== host) return false;
      return on.to === "villain"
        ? host === game.activeVillainId
        : game.players.some((seat) => seat.identity.instanceId === host);
    }
    case "counterRemoved":
      return (
        event.type === "counterRemoved" &&
        event.counterType === on.counter &&
        game.instances[event.instanceId]?.cardId === on.cardId
      );
    case "abilityResolved":
      return event.type === "abilityResolved" && event.abilityId === on.abilityId;
  }
}

/** The log this game was composed with, so a retried or resumed issue remembers the same past. */
function holds(beat: BattleBeat, game: GameState): boolean {
  // An eliminated player's identity has left play, so it no longer keeps the ally of that name out.
  const plays = (hero: string) =>
    game.players.some((seat) => !seat.eliminated && nameOf(game, seat.identity.cardId) === hero);
  if (beat.unlessHero && plays(beat.unlessHero)) return false;
  if (beat.onlyHero && !plays(beat.onlyHero)) return false;
  return !beat.when || logConditionHolds(beat.when, game.campaign?.log.shared ?? {});
}

/** Whether a `when` holds in a campaign log's shared fields; "What's different in this mission" asks the same way. */
export function logConditionHolds(
  { flag, is, atLeast = 1 }: NonNullable<BattleBeat["when"]>,
  shared: Readonly<Record<string, LogValue>>,
): boolean {
  return countOf(shared[flag]) >= atLeast === is;
}

const nameOf = (game: GameState, id: CardId): string | undefined => game.cardPool[id as string]?.name;

function countOf(value: LogValue | undefined): number {
  switch (value?.kind) {
    case "flag":
      return value.value ? 1 : 0;
    case "number":
      return value.value;
    case "cardList":
      return value.cardIds.length;
    case "cardRef":
      return value.cardId ? 1 : 0;
    default:
      return 0;
  }
}

/** The identity card of the hero a beat's `{holder}` names, or undefined. */
function holderOf(beat: BattleBeat, game: GameState, events: readonly GameEvent[]): CardId | undefined {
  if (beat.on.kind === "playerCardTaken") {
    const taken = setBy(beat.on, events, game);
    const owner = taken?.type === "cardMoved" ? game.instances[taken.instanceId]?.ownerId : undefined;
    return game.players.find((seat) => seat.playerId === owner)?.identity.cardId;
  }
  if (beat.on.kind === "attached") {
    const { cardId } = beat.on;
    const hosts = Object.values(game.instances).flatMap((card) => (card.cardId === cardId ? [card.attachedTo] : []));
    return game.players.find((seat) => hosts.includes(seat.identity.instanceId))?.identity.cardId;
  }
  const value = beat.when ? game.campaign?.log.shared[beat.when.flag] : undefined;
  return value?.kind === "cardRef" && value.cardId ? value.cardId : undefined;
}

function worded(beat: BattleBeat, game: GameState, events: readonly GameEvent[]): BattleLine {
  const you = speakingSeat(game);
  const first = game.players.find((seat) => seat.playerId === game.firstPlayerId) ?? you;
  const friend = game.players.find((seat) => seat.playerId !== you.playerId && !seat.eliminated);
  const holder = printedName(game, holderOf(beat, game, events) ?? you.identity.cardId);
  const named = (words: string): string =>
    comicTextIn(words)
      .replaceAll("{you}", printedName(game, you.identity.cardId))
      .replaceAll("{first}", printedName(game, first.identity.cardId))
      .replaceAll("{friend}", friend ? printedName(game, friend.identity.cardId) : "")
      .replaceAll("{holder}", holder);
  const text = named(friend || !beat.solo ? beat.text : beat.solo);
  const by =
    beat.voice === "you"
      ? you.identity.cardId
      : beat.voice === "villain"
        ? game.instances[game.activeVillainId]?.cardId
        : undefined;
  return {
    id: beat.id,
    voice: beat.voice,
    speaker: by === undefined ? null : { name: printedName(game, by), cardId: by },
    ...(beat.voice === "you" ? heroWords(game, you.identity.cardId, text) : { text }),
    note: beat.note ? named(beat.note) : null,
    citation: beat.citation ?? null,
  };
}

/** What a hero's bubble says for `words`: Groot only ever says the one thing, and the words are what he means. */
export function heroWords(game: GameState, id: CardId, words: string): { text: string; meaning?: string } {
  return game.cardPool[id as string]?.name === "Groot" ? { text: t("story.groot"), meaning: words } : { text: words };
}

/** The card's printed name in the app language: a hero is named as the hero, whatever form they are in. */
export function printedName(game: GameState, id: CardId): string {
  return localizedFaceOf(id as string, languageNow())?.n ?? game.cardPool[id as string]?.name ?? "";
}

/** Whoever's turn it is, else the first player, else anyone still in the game. */
function speakingSeat(game: GameState): GameState["players"][number] {
  const turn: PlayerId = "activePlayerId" in game.step ? game.step.activePlayerId : game.firstPlayerId;
  const alive = game.players.filter((seat) => !seat.eliminated);
  return (
    alive.find((seat) => seat.playerId === turn) ??
    alive.find((seat) => seat.playerId === game.firstPlayerId) ??
    alive[0] ??
    game.players[0]!
  );
}
