/**
 * Which story lines a battle tells right now (#1681, `campaign/battle/`): matches the events of the command just applied
 * against the issue's beats and words them for the heroes in this game. Pure, and never an input to the game.
 */
import type { CardId } from "@mc/content";
import type { GameEvent, GameState, PlayerId } from "@mc/engine";
import { battleStoryFor } from "../campaign/battle/index.js";
import type { BattleBeat, BattleMoment, BattleVoice } from "../campaign/battle/battle-story.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import { languageNow } from "../i18n/translate.js";
import { localizedFaceOf } from "./card-text.js";
import type { CampaignBeatConfig } from "./campaign-beat-model.js";

export interface BattleLine {
  readonly id: string;
  readonly voice: BattleVoice;
  /** Who is speaking, for the bubble's name and portrait: a hero's identity card, the villain's card, or null. */
  readonly speaker: { readonly name: string; readonly cardId: CardId } | null;
  readonly text: string;
  readonly note: string | null;
  readonly citation: string | null;
}

/** At most this many lines after one command: a long resolution is not a monologue. */
const MOST_AT_ONCE = 2;

/** The lines the battle opens with. The caller asks once, at the start of a new game. */
export function battleOpening(game: GameState, config: CampaignBeatConfig | null): BattleLine[] {
  return linesOf(game, config, new Set(), ({ on }) => on.kind === "opening");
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
  return linesOf(game, config, told, ({ on }) => events.some((event) => sets(on, event, game)));
}

function linesOf(
  game: GameState,
  config: CampaignBeatConfig | null,
  told: ReadonlySet<string>,
  due: (beat: BattleBeat) => boolean,
): BattleLine[] {
  const campaign = config?.campaign;
  if (!campaign) return [];
  return battleStoryFor(campaign.campaignId, campaign.nodeId)
    .filter((beat) => !told.has(beat.id) && due(beat) && holds(beat, game))
    .slice(0, MOST_AT_ONCE)
    .map((beat) => worded(beat, game));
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
  }
}

/** The log this game was composed with, so a retried or resumed issue remembers the same past. */
function holds(beat: BattleBeat, game: GameState): boolean {
  if (!beat.when) return true;
  const value = game.campaign?.log.shared[beat.when.flag];
  return (value?.kind === "flag" && value.value) === beat.when.is;
}

function worded(beat: BattleBeat, game: GameState): BattleLine {
  const you = speakingSeat(game);
  const first = game.players.find((seat) => seat.playerId === game.firstPlayerId) ?? you;
  const friend = game.players.find((seat) => seat.playerId !== you.playerId && !seat.eliminated);
  const text = comicTextIn(friend || !beat.solo ? beat.text : beat.solo)
    .replaceAll("{you}", printedName(game, you.identity.cardId))
    .replaceAll("{first}", printedName(game, first.identity.cardId))
    .replaceAll("{friend}", friend ? printedName(game, friend.identity.cardId) : "");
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
    text,
    note: beat.note ? comicTextIn(beat.note) : null,
    citation: beat.citation ?? null,
  };
}

/** The card's printed name in the app language: a hero is named as the hero, whatever form they are in. */
function printedName(game: GameState, id: CardId): string {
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
