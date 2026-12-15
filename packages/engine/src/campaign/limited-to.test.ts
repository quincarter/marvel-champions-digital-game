/**
 * A card a pack limits to a campaign (`PlayerCard.limitedTo.campaign`, issue #1443 §1) inside that campaign: the
 * campaign's own deckbuilding choices offer it and its "maximum copies" grant counts it (MC27 p. 22's Aspect Advantage
 * shape, as `new-primitives.test.ts` builds it), while a card limited to another campaign stays out.
 */
import { describe, expect, it } from "vitest";
import { CORE_CARDS, campaignId, cardId, scenarioId, type AnyCard, type PlayModes } from "@mc/content";
import type { CampaignDefinition } from "../campaign.js";
import { stubAlly } from "../testing/fixtures.js";
import { createCampaignLog, resolveBetweenGames } from "./runner.js";

const CAMPAIGN_ID = campaignId("limited-test");
const MODES: PlayModes = { campaign: { campaignId: CAMPAIGN_ID } };
const SPIDER_MAN = cardId("01001a");
const HERE = {
  ...stubAlly({ id: "x-moloid", cost: 1, atk: 1, thw: 1, hp: 2 }),
  limitedTo: { campaign: "limited-test" },
};
const THERE = { ...stubAlly({ id: "x-elsewhere", cost: 1, atk: 1, thw: 1, hp: 2 }), limitedTo: { campaign: "other" } };
const POOL: readonly AnyCard[] = [...CORE_CARDS, HERE, THERE];

const definition: CampaignDefinition = {
  campaignId: CAMPAIGN_ID,
  version: "1",
  logFields: [],
  loss: { retry: "free", retryBaseline: "nodeStart" },
  graph: {
    kind: "linear",
    nodes: [
      {
        id: "only",
        label: "Only",
        scenario: { kind: "fixed", scenarioId: scenarioId("limited-test-scenario") },
        setup: [
          {
            id: "only.setup.pick",
            text: "Each player chooses a card in their collection and adds the maximum number of copies of it.",
            citation: "test",
            step: {
              kind: "betweenGames",
              ops: [
                {
                  kind: "forEachSeat",
                  ops: [
                    { kind: "choose", slot: "pick", chooser: "eachSeat", from: { kind: "collection", filter: {} } },
                    {
                      kind: "grantCard",
                      seat: "self",
                      card: { kind: "choice", slot: "pick" },
                      permanence: "campaign",
                      copies: "maximum",
                    },
                  ],
                },
              ],
            },
          },
        ],
        victory: [],
      },
    ],
  },
} as CampaignDefinition;

const log = () =>
  createCampaignLog(definition, {
    id: "run",
    seats: [
      {
        seatNumber: 1,
        identityCardId: SPIDER_MAN,
        deck: { identityCardId: SPIDER_MAN, aspects: ["justice"], cards: [] },
      },
    ],
    modes: MODES,
    poolVersion: "test",
    seed: 1,
  });

describe("limitedTo.campaign inside its campaign (#1443 §1)", () => {
  it("the collection choice offers this campaign's limited card, not another campaign's", () => {
    const pending = resolveBetweenGames(definition, log(), { pool: POOL }, MODES);
    if (pending.kind !== "pending") throw new Error("expected the choice");
    expect(pending.choice.options).toContain(HERE.id);
    expect(pending.choice.options).not.toContain(THERE.id);
  });

  it("a 'maximum' grant of it adds every copy its limit allows", () => {
    const settled = resolveBetweenGames(definition, log(), { pool: POOL }, MODES, [
      { instructionId: "only.setup.pick", slot: "pick", seatNumber: 1, picked: [HERE.id] },
    ]);
    if (settled.kind !== "done") throw new Error("unexpected pending choice");
    expect(settled.value.seats[0]?.grants.filter((grant) => grant.cardId === HERE.id)).toHaveLength(3);
  });
});
