/**
 * The Mission guide opened from a running Balanced game (#1678) names the toggles that game was built with. The game's
 * frozen log leaves out a flag nothing in the game reads, so the games here are really composed, not made up.
 */
import { campaignDefinitionOf, gmwBalancedHiddenFields, GMW_BALANCED_TOGGLES } from "@mc/cards";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, type PlayModes } from "@mc/content";
import {
  createCampaignLog,
  resolveBetweenGames,
  startGameFromLog,
  type CampaignChoiceAnswer,
  type CampaignGameInput,
} from "@mc/engine";
import { describe, expect, test } from "vitest";
import { balancedTogglesIn } from "./mission-guide.js";

const GMW = campaignDefinitionOf("gmw")!;
const MODES: PlayModes = { campaign: { campaignId: GMW.campaignId, balanced: true } };

function gameAt(nodeId: string, seatCount: number, toggles: readonly string[]): CampaignGameInput {
  const fresh = createCampaignLog(GMW, {
    id: `guide-${nodeId}`,
    seats: CORE_STARTER_DECKS.slice(0, seatCount).map((starter, index) => ({
      seatNumber: index + 1,
      identityCardId: starter.identityCardId,
      deck: { identityCardId: starter.identityCardId, aspects: starter.aspects, cards: [...starter.cards] },
    })),
    modes: MODES,
    poolVersion: "test",
    seed: 7,
    hiddenFields: gmwBalancedHiddenFields({
      enabled: true,
      toggles: GMW_BALANCED_TOGGLES.map(({ id }) => id).filter((id) => toggles.includes(id)),
    }),
  });
  const log = { ...fresh, position: { ...fresh.position, nextNodeId: nodeId } };
  const answers: CampaignChoiceAnswer[] = [];
  for (let round = 0; round < 60; round++) {
    const result = resolveBetweenGames(GMW, log, { pool: PLAYABLE_CARDS }, MODES, answers);
    if (result.kind === "done") return startGameFromLog(GMW, result.value).input;
    const { choice } = result;
    answers.push({ ...choice, picked: choice.optional ? [] : choice.options.slice(0, 1) });
  }
  throw new Error("the runner kept asking");
}

const shownIn = (game: CampaignGameInput): readonly string[] => balancedTogglesIn(game.log, game.instructions);

describe("the Balanced toggles a running game's guide names", () => {
  test.each(GMW_BALANCED_TOGGLES.map(({ id, nodeId }) => [id, nodeId] as const))("%s at %s", (id, nodeId) => {
    expect(shownIn(gameAt(nodeId, 3, [id]))).toEqual([id]);
    expect(shownIn(gameAt(nodeId, 3, []))).toEqual([]);
  });

  test("a toggle that does nothing for this many players is not named", () => {
    expect(shownIn(gameAt("infiltrate-the-museum", 2, ["expertGallery", "trimStandard"]))).toEqual(["trimStandard"]);
  });
});
