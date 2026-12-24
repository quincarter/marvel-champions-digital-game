/**
 * What the achievements need to know about a finished game, kept on its save row (`SaveMeta.summary`).
 *
 * Everything else an achievement reads (outcome, scenario, heroes, round) is already on the row; these are the counts
 * it isn't: why a loss happened, how many heroes fell, how a winning hero stood at the end, and whether an ally was
 * ever played. Derived from the engine's final state and the game record (`game-record.ts`, itself folded from the
 * engine's events), never decided here. Plain data, so it stores and structured-clones as is.
 *
 * Pure: no storage, no Phaser. A game still being played has no summary (null).
 */
import {
  controllerOf,
  getInstance,
  remainingHitPoints,
  type CompetitiveCondition,
  type CompetitiveOutcome,
  type EngineDeps,
  type GameState,
  type PlayerId,
  type ResourcePool,
  type TieBreakMeasure,
} from "@mc/engine";
import type { CorePlayer } from "@mc/cards";
import type { CardWin, GameRecord } from "./game-record.js";
import { boostsFold, type BoostsCounters } from "./record-boosts.js";
import { featsFold, type FeatsCounters } from "./record-feats.js";
import { togetherFold, type TogetherCounters } from "./record-together.js";
import { endStateOf, type EndStateCounters } from "./summary-end-state.js";

/**
 * The summary's shape version (`GameSummary.version`), bumped when a summary gains numbers a backfill should fill in
 * on games finished before them (`engine/summary-backfill.ts`):
 *
 * - 1 (absent): up to the per-seat card numbers, the villains and the side schemes.
 * - 2: draws, resources, the cards paid with, best turns, the allies' numbers, the encounter cards revealed, what hurt
 *   the heroes and the card that dealt the final blow.
 * - 3: the same fields, a hand card's resources priced as the engine priced them (a doubling or a conversion counted),
 *   so a version 2 summary is replayed again for them.
 * - 4: the cards spent from hand counted for every payment, a prompted or an effect's too (the engine's
 *   `paymentCommitted`), so the resources, the cards paid with and the cards discarded to pay are recounted.
 * - 5: what dealt the defeating blow at a loss to every hero falling (`defeatedBy`, `defeatedByCardId`).
 * - 6: each seat's deck (`starterDeckId`, `deckId`, `deckName`) and the cards it drew (`drawnCards`), for the per-deck
 *   views of every seat at the table (#756).
 * - 7: the multiplayer achievements' counters (#909): `together`, `feats`, `boosts` and `endState`.
 * - 8: each seat's damage and thwart by the card that dealt it (`damageBy`, `thwartBy`) and the resources its plays
 *   saved on their printed costs (`costSaved`, `playedFree`), for the Cards tab (#1424). The final blow names the event or
 *   upgrade whose "(attack)" it was, before the hero attacking with it.
 * - 9: the card whose own text won the game (`wonBy`), for Past games and the final blow stats (#1655).
 */
export const SUMMARY_VERSION = 9;

/**
 * Why a game was lost, in the terms the "Read the Room" and "Respawn Pending" achievements care about. `competitive`:
 * a Civil War Competitive game (issue #883), whatever any one team's result; its result is `GameSummary.competitive`.
 */
export type LossReason = "playersDefeated" | "schemeCompleted" | "conceded" | "competitive" | "other";

/**
 * A competitive game's result (issue #883, MC56 p. 17), kept apart from the cooperative numbers for PvP tracking
 * (#909). A competitive game counts as played only (the owner, 2026-11-20): every win/loss reader leaves its save out
 * (`isCompetitiveSave`), so this is the one place its result is read from. The same on every device: each seat's
 * result is its team's, whoever held it.
 */
export interface CompetitiveSummary {
  /** `teamConceded`: a team forfeited; `competitiveEnded`: every other end. */
  readonly reason: CompetitiveOutcome["reason"];
  readonly decision: CompetitiveOutcome["decision"];
  readonly teams: readonly {
    readonly teamId: string;
    readonly side: "registration" | "resistance" | null;
    readonly result: "win" | "loss" | "tie";
    /** The win conditions the team met, in order (MC56 p. 17). */
    readonly conditions: readonly CompetitiveCondition[];
    /** The engine players (`p1`..) on the team. */
    readonly playerIds: readonly string[];
  }[];
  /** Each seat's team result, in seat order (as `GameSummary.seats`). */
  readonly seats: readonly ("win" | "loss" | "tie")[];
  /** With a tie on conditions: whether the tie-breaks were played, and the measure that decided (null: still tied). */
  readonly tieBreak?: { readonly applied: boolean; readonly decidedBy: TieBreakMeasure | null };
  /** With `teamConceded`: the engine player whose concession it was. */
  readonly concededBy?: string;
}

/** The competitive part of a summary, or undefined for a cooperative game. */
function competitiveSummaryOf(state: GameState): CompetitiveSummary | undefined {
  const outcome = state.outcome;
  if (outcome?.result !== "teams") return undefined;
  const teamOfPlayer = (playerId: string) =>
    outcome.teams.find((team) =>
      (state.teams ?? []).some(
        (stored) => stored.teamId === team.teamId && (stored.playerIds as readonly string[]).includes(playerId),
      ),
    );
  return {
    reason: outcome.reason,
    decision: outcome.decision,
    teams: outcome.teams.map((team) => ({
      teamId: team.teamId as string,
      side: team.side,
      result: team.result,
      conditions: team.conditions,
      playerIds: (state.teams?.find((stored) => stored.teamId === team.teamId)?.playerIds ?? []) as readonly string[],
    })),
    seats: state.players.map((player) => teamOfPlayer(player.playerId as string)?.result ?? "tie"),
    ...(outcome.tieBreak
      ? { tieBreak: { applied: outcome.tieBreak.applied, decidedBy: outcome.tieBreak.decidedBy ?? null } }
      : {}),
    ...(outcome.concededBy ? { concededBy: outcome.concededBy as string } : {}),
  };
}

/**
 * What defeated the last hero standing (`GameRecord.lastEliminated.hit`): the villain's attack, a minion's attack,
 * anything else from a card no player owns (a treachery, an attachment, a side scheme, an enemy's ability that is not
 * its attack, whether it dealt damage or defeated the hero outright), or something else (the hero's own side, or nothing
 * the engine can name).
 */
export type DefeatCause = "villainAttack" | "minionAttack" | "encounterCard" | "other";

/**
 * One seat's game, for the stats screen (`view/player-stats-model.ts`): who they played, what was in their deck and
 * what they did with it. Every count is the game record's.
 */
export interface SeatSummary {
  readonly identityCardId: string;
  /** The deck's aspects, read from the aspect cards in it (a starter deck's included); empty for a deck of none. */
  readonly aspects: readonly string[];
  /** Each card the seat brought in its deck, once, whatever its copies (identity and encounter cards are not). */
  readonly deck: readonly string[];
  readonly plays: Readonly<Record<string, number>>;
  readonly activations: Readonly<Record<string, number>>;
  /** Cards of the seat's that came into play, played or put into play (`SeatRecord.entered`). */
  readonly entered: Readonly<Record<string, number>>;
  readonly damage: number;
  readonly thwart: number;
  /** The seat's hero was defeated during the game. */
  readonly defeated: boolean;
  /** The seat sat the scenario out (`SeatRecord.satOut`). */
  readonly satOut?: true;
  /** Cards drawn (`SeatRecord.drawn`). This and the fields below are absent on a summary before version 2. */
  readonly drawn?: number;
  /** Resources generated paying costs, by type (`SeatRecord.resources`). */
  readonly resources?: ResourcePool;
  /** Cards paid with, by card id, and how many of those were spent from hand (`SeatRecord.paidWith`). */
  readonly paidWith?: Readonly<Record<string, number>>;
  readonly discardedToPay?: number;
  /** The most damage and the most thwart in one of the seat's turns (`SeatRecord.bestTurn`). */
  readonly bestTurn?: { readonly damage: number; readonly thwart: number };
  /** By ally card id: damage to enemies, defenses, and defeats while defending (`SeatRecord.allyDamage` and on). */
  readonly allyDamage?: Readonly<Record<string, number>>;
  readonly allyBlocks?: Readonly<Record<string, number>>;
  readonly allyDiedBlocking?: Readonly<Record<string, number>>;
  /** Cards drawn by card id, the opening hand included (`SeatRecord.drawnCards`). Absent before version 6. */
  readonly drawnCards?: Readonly<Record<string, number>>;
  /** The precon the seat played (`CorePlayer.starterDeckId`); absent for a saved deck or before version 6. */
  readonly starterDeckId?: string;
  /** The saved deck the seat played (`CorePlayer.deckId`) and its name then; absent for a precon or before version 6. */
  readonly deckId?: string;
  readonly deckName?: string;
  /**
   * `damage` and `thwart` by the card that dealt or removed it, an identity by its face (`SeatRecord.damageBy`,
   * `cardFaceOfKey`). Absent before version 8.
   */
  readonly damageBy?: Readonly<Record<string, number>>;
  readonly thwartBy?: Readonly<Record<string, number>>;
  /** Resources saved on printed costs, and plays that cost nothing, by card id (`SeatRecord.costSaved`). Absent before version 8. */
  readonly costSaved?: Readonly<Record<string, number>>;
  readonly playedFree?: Readonly<Record<string, number>>;
}

/** A seat standing when the game was won. */
export interface WinningSeat {
  /** The seat's identity card id (the hero a "Win with X" achievement names). */
  readonly identityCardId: string;
  /** Hit points left on the identity at the win; null when the engine can't say. */
  readonly hitPoints: number | null;
  /** True when the seat ended in hero form, false in alter-ego form. */
  readonly inHeroForm: boolean;
}

export interface GameSummary {
  /** Null for a win. */
  readonly lossReason: LossReason | null;
  /** At a `playersDefeated` loss, what dealt the defeating blow; null for any other result. Absent before version 5. */
  readonly defeatedBy?: DefeatCause | null;
  /** The card that dealt that blow, or null when none is known. Absent before version 5. */
  readonly defeatedByCardId?: string | null;
  /** Identity defeats during the game: seats eliminated by play, not seats that sat the scenario out. */
  readonly heroesDefeated: number;
  /** The seats still standing at a win; empty for any other result. */
  readonly winners: readonly WinningSeat[];
  /** Allies played by any seat, over the whole game. */
  readonly alliesPlayed: number;
  /**
   * At a win, the identity card id of the seat whose card dealt the villain its last damage (the game record's last
   * blow, attributed like the game-over screen: the card's controller, else its owner); null when no seat did. Absent
   * on a summary written before the field existed.
   */
  readonly finalBlowBy?: string | null;
  /** Team-Up cards played by any seat, over the whole game. Absent on a summary written before the field existed. */
  readonly teamUpsPlayed?: number;
  /** Each seat's game, in seat order. Absent on a summary written before the field existed. */
  readonly seats?: readonly SeatSummary[];
  /**
   * The scenario's villains by name (a villain's stage cards share one), in the order the game built them. Absent on an
   * older summary.
   */
  readonly villains?: readonly string[];
  /** Side schemes that came into play, and those defeated, by card id. Absent on an older summary. */
  readonly sideSchemes?: {
    readonly seen: Readonly<Record<string, number>>;
    readonly defeated: Readonly<Record<string, number>>;
  };
  /** `SUMMARY_VERSION` when it was written; absent on a version 1 summary. */
  readonly version?: number;
  /** Encounter cards revealed, by card id (`GameRecord.encounterRevealed`). Absent before version 2. */
  readonly encounterRevealed?: Readonly<Record<string, number>>;
  /** Damage to the heroes and their allies by encounter cards, by card id (`GameRecord.hurtBy`). Absent before version 2. */
  readonly hurtBy?: Readonly<Record<string, number>>;
  /**
   * At a win, the card id of the card that dealt the villain its last damage (an event or upgrade whose "(attack)" it
   * was, before the hero attacking with it; `finalBlowBy` names the seat); null when the engine named none or for any
   * other result. Absent before version 2.
   */
  readonly finalBlowCardId?: string | null;
  /**
   * The card that attacked with `finalBlowCardId`, where that is another card: the hero or ally an event made attack.
   * Absent where the card dealt the blow itself, and before version 8.
   */
  readonly finalBlowDealerCardId?: string;
  /**
   * At a win a card's own text brought about, that card: the engine's outcome reads `villainDefeated` for every win, so
   * this alone tells the two apart. Null for a win by the villain's defeat and for any other result. Absent before
   * version 9.
   */
  readonly wonBy?: CardWin | null;
  /** A competitive game's own result (`CompetitiveSummary`); absent for every cooperative game. */
  readonly competitive?: CompetitiveSummary;
  /** What seats did for or to each other (`record-together.ts`). Absent before version 7. */
  readonly together?: TogetherCounters;
  /** One-game feats (`record-feats.ts`). Absent before version 7. */
  readonly feats?: FeatsCounters;
  /** Boosts, and Epic and competitive remote moves (`record-boosts.ts`). Absent before version 7. */
  readonly boosts?: BoostsCounters;
  /** How the game stood at its end (`summary-end-state.ts`). Absent before version 7. */
  readonly endState?: EndStateCounters;
}

/** The four aspects and 'Pool, as a deck's aspect cards name them (`Aspect`); basic and hero cards are neither. */
const DECK_ASPECTS: ReadonlySet<string> = new Set(["aggression", "justice", "leadership", "protection", "pool"]);
const DECK_TYPES: ReadonlySet<string> = new Set([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

/**
 * The cards a seat could play (its deck at the start, `SeatRecord.deck`, else every instance it owns of a player deck
 * card type), and the aspects among every card it brought.
 */
function deckOf(
  state: GameState,
  playerId: PlayerId,
  atStart: readonly string[] | undefined,
): { readonly deck: string[]; readonly aspects: string[] } {
  const deck = new Set<string>();
  const aspects = new Set<string>();
  for (const instance of Object.values(state.instances)) {
    if (instance.ownerId !== playerId) continue;
    const card = state.cardPool[instance.cardId];
    if (!card || !DECK_TYPES.has(card.type)) continue;
    deck.add(instance.cardId);
    if ("aspect" in card && DECK_ASPECTS.has(card.aspect)) aspects.add(card.aspect);
  }
  return { deck: atStart ? [...atStart] : [...deck].sort(), aspects: [...aspects].sort() };
}

/** The deck a seat was set up with, from the game's config (a precon's id, or a saved deck's id and name). */
function deckRefOf(player: CorePlayer | undefined): Pick<SeatSummary, "starterDeckId" | "deckId" | "deckName"> {
  if (!player) return {};
  if ("starterDeckId" in player) return { starterDeckId: player.starterDeckId };
  return {
    ...(player.deckId ? { deckId: player.deckId } : {}),
    ...(player.deckName ? { deckName: player.deckName } : {}),
  };
}

function seatSummariesOf(state: GameState, record: GameRecord, players?: readonly CorePlayer[]): SeatSummary[] {
  return state.players.map((player, index) => {
    const seat = record.seats.find((s) => s.playerId === player.playerId);
    return {
      identityCardId: player.identity.cardId as string,
      ...deckOf(state, player.playerId, seat?.deck),
      plays: seat?.plays ?? {},
      entered: seat?.entered ?? {},
      activations: seat?.activations ?? {},
      damage: seat?.damage ?? 0,
      thwart: seat?.thwart ?? 0,
      defeated: (seat?.defeatedInRound ?? null) !== null,
      ...(seat?.satOut ? { satOut: true as const } : {}),
      drawn: seat?.drawn ?? 0,
      resources: seat?.resources ?? { physical: 0, mental: 0, energy: 0, wild: 0 },
      paidWith: seat?.paidWith ?? {},
      discardedToPay: seat?.discardedToPay ?? 0,
      bestTurn: seat?.bestTurn ?? { damage: 0, thwart: 0 },
      allyDamage: seat?.allyDamage ?? {},
      allyBlocks: seat?.allyBlocks ?? {},
      allyDiedBlocking: seat?.allyDiedBlocking ?? {},
      drawnCards: seat?.drawnCards ?? {},
      damageBy: seat?.damageBy ?? {},
      thwartBy: seat?.thwartBy ?? {},
      costSaved: seat?.costSaved ?? {},
      playedFree: seat?.playedFree ?? {},
      ...deckRefOf(players?.[index]),
    };
  });
}

/** Every villain the game built, by name: each one's stages count once. */
function villainsOf(state: GameState): string[] {
  const names = new Set<string>();
  for (const instance of Object.values(state.instances)) {
    const card = state.cardPool[instance.cardId];
    if (card?.type === "villain") names.add(card.name);
  }
  return [...names];
}

const lossReasonOf = (outcome: NonNullable<GameState["outcome"]>): LossReason | null => {
  if (outcome.result === "win") return null;
  if (outcome.result === "conceded") return "conceded";
  // A competitive game has a result per team, never one for the table: its own field holds it (`competitive`).
  if (outcome.result === "teams") return "competitive";
  if (outcome.result !== "loss") return "other";
  if (outcome.reason === "mainSchemeCompleted") return "schemeCompleted";
  if (outcome.reason === "allPlayersDefeated") return "playersDefeated";
  return "other";
};

function defeatCauseOf(record: GameRecord): DefeatCause {
  const hit = record.lastEliminated?.hit;
  if (hit?.attack && hit.role === "villain") return "villainAttack";
  if (hit?.attack && hit.role === "minion") return "minionAttack";
  return hit?.hurt ? "encounterCard" : "other";
}

function finalBlowIdentityOf(state: GameState, record: GameRecord): string | null {
  const source = record.lastVillainDamage?.sourceInstanceId ?? null;
  if (!source) return null;
  const playerId = controllerOf(state, source) ?? getInstance(state, source)?.ownerId ?? null;
  const player = state.players.find((p) => p.playerId === playerId);
  return player ? (player.identity.cardId as string) : null;
}

function finalBlowCardOf(state: GameState, record: GameRecord): string | null {
  const blow = record.lastVillainDamage;
  if (blow?.sourceCardId) return blow.sourceCardId;
  // A record from before the mark kept the card: read it from the instance.
  const source = blow?.sourceInstanceId ?? null;
  return source ? ((getInstance(state, source)?.cardId as string | undefined) ?? null) : null;
}

/** The summary of a finished game, or null while the game is still being played. */
export function summarizeGame(
  state: GameState,
  record: GameRecord,
  deps?: EngineDeps,
  /** The game's seats as configured (`SessionConfig.players`, in seat order), for each seat's deck. */
  players?: readonly CorePlayer[],
): GameSummary | null {
  const outcome = state.outcome;
  if (!outcome) return null;
  // A competitive game is no table win: no winners and no final blow; its result is `competitive` (issue #883).
  const won = outcome.result === "win";
  const competitive = competitiveSummaryOf(state);
  const lossReason = lossReasonOf(outcome);
  const wiped = lossReason === "playersDefeated";
  const finalBlowDealer = won ? record.lastVillainDamage?.dealtByCardId : undefined;
  return {
    lossReason,
    defeatedBy: wiped ? defeatCauseOf(record) : null,
    defeatedByCardId: wiped ? (record.lastEliminated?.hit?.sourceCardId ?? null) : null,
    heroesDefeated: record.seats.filter((seat) => seat.defeatedInRound !== null).length,
    winners: won
      ? state.players
          .filter((player) => !player.eliminated)
          .map((player) => ({
            identityCardId: player.identity.cardId as string,
            hitPoints: remainingHitPoints(state, player.identity.instanceId, deps) ?? null,
            inHeroForm: player.identity.form === "hero",
          }))
      : [],
    alliesPlayed: record.seats.reduce((sum, seat) => sum + (seat.alliesPlayed ?? 0), 0),
    finalBlowBy: won ? finalBlowIdentityOf(state, record) : null,
    teamUpsPlayed: record.seats.reduce((sum, seat) => sum + (seat.teamUpsPlayed ?? 0), 0),
    seats: seatSummariesOf(state, record, players),
    villains: villainsOf(state),
    sideSchemes: { seen: record.sideSchemesSeen ?? {}, defeated: record.sideSchemesDefeated ?? {} },
    version: SUMMARY_VERSION,
    encounterRevealed: record.encounterRevealed ?? {},
    hurtBy: record.hurtBy ?? {},
    finalBlowCardId: won ? finalBlowCardOf(state, record) : null,
    ...(finalBlowDealer ? { finalBlowDealerCardId: finalBlowDealer } : {}),
    wonBy: won ? (record.wonBy ?? null) : null,
    ...(competitive ? { competitive } : {}),
    // A record folded before the counters existed has none: each fold's fresh state finishes as no counts.
    together: togetherFold.finish(record.together ?? togetherFold.init()),
    feats: featsFold.finish(record.feats ?? featsFold.init()),
    boosts: boostsFold.finish(record.boosts ?? boostsFold.init()),
    endState: endStateOf(state, record, deps),
  };
}
