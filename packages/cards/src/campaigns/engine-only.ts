import type { CampaignDefinition } from "@mc/engine";

/**
 * Campaign features no base campaign uses yet, as example definitions the mod SDK walks with the base campaigns for
 * `SUPPORTED_DSL_FEATURES`, so a pack that uses one is not refused as "needs an app update" by a build that has it.
 * Not a playable campaign: nothing lists or runs it.
 */
export const ENGINE_ONLY_CAMPAIGN_EXAMPLES: readonly CampaignDefinition[] = [
  {
    campaignId: "engine-only-example",
    version: "1",
    logFields: [
      {
        id: "hp",
        label: "Remaining hit points",
        scope: "perSeat",
        type: { kind: "number", min: 0 },
        citation: "example",
      },
    ],
    graph: {
      kind: "linear",
      nodes: [
        {
          id: "one",
          label: "One",
          scenario: { kind: "fixed", scenarioId: "example" },
          setup: [],
          victory: [
            {
              id: "example.switch",
              text: "A player may switch their hero (offerHeroSwitch, seatPlays).",
              citation: "example",
              when: { kind: "not", of: { kind: "seatPlays", identity: "example" } },
              step: {
                kind: "betweenGames",
                ops: [
                  {
                    kind: "offerHeroSwitch",
                    seat: "each",
                    identity: "example",
                    record: [{ field: "hp", value: 1 }],
                    keepGrants: "legal",
                  },
                ],
              },
            },
          ],
        },
      ],
    },
    loss: { retry: "free", retryBaseline: "nodeStart", citation: "example" },
  } as unknown as CampaignDefinition,
];
