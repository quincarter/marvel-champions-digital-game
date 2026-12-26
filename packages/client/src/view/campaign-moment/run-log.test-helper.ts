/**
 * Real campaign logs for the Briefing moments' tests: the real definition and runner, with a game's outcome handed over as
 * the writes its Victory would record (no game can be played to a win here).
 */
import {
  applyCampaignResult,
  createCampaignLog,
  resolveBetweenGames,
  type CampaignChoiceAnswer,
  type CampaignDefinition,
  type CampaignGameResult,
  type CampaignLog,
  type CampaignPendingChoice,
  type CampaignRunnerResult,
  type LogValue,
} from "@mc/engine";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { preconDecks } from "../deck-list-model.js";

const deps = { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) };

function settle<T>(step: (answers: readonly CampaignChoiceAnswer[]) => CampaignRunnerResult<T>): T {
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 64; guard++) {
    const result = step(answers);
    if (result.kind === "done") return result.value;
    const choice: CampaignPendingChoice = result.choice;
    answers.push({
      instructionId: choice.instructionId,
      slot: choice.slot,
      seatNumber: choice.seatNumber,
      picked: choice.optional ? [] : [choice.options[0]!],
    });
  }
  throw new Error("the runner never settled");
}

export function newRun(definition: CampaignDefinition, heroes: readonly string[]): CampaignLog {
  const decks = preconDecks(POOL_VERSION);
  return createCampaignLog(definition, {
    id: `run-${definition.campaignId as string}`,
    seats: heroes.map((hero, index) => {
      const deck = decks.find((candidate) => (candidate.id as string).includes(hero))!;
      return { seatNumber: index + 1, identityCardId: deck.identityCardId, deck };
    }),
    modes: { campaign: { campaignId: definition.campaignId } },
    poolVersion: "test",
    seed: 7,
  });
}

/** One write a Victory instruction records. */
export type Write = readonly [instructionId: string, field: string, value: LogValue];

export function play(
  definition: CampaignDefinition,
  log: CampaignLog,
  outcome: "won" | "lost",
  writes: readonly Write[] = [],
): CampaignLog {
  const composed = settle((answers) => resolveBetweenGames(definition, log, deps, log.modes, answers));
  const result: CampaignGameResult = {
    nodeId: composed.position.nextNodeId ?? composed.attempt!.nodeId,
    outcome,
    records: writes.map(([instructionId, field, value]) => ({
      instructionId,
      write: { field, seatNumber: null, mode: "set", value },
    })),
    removedFromCampaign: [],
    logWrites: [],
    expiringGrants: [],
  };
  return settle((answers) =>
    applyCampaignResult(definition, composed, result, { at: 1, gameId: "test" }, deps, answers),
  );
}

export const flag = (value: boolean): LogValue => ({ kind: "flag", value });
export const count = (value: number): LogValue => ({ kind: "number", value });
export const list = (...cardIds: string[]): LogValue => ({ kind: "cardList", cardIds: cardIds as never });
