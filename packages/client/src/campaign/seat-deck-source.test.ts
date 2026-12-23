/**
 * A campaign game names the deck each seat plays, as an ordinary game does (issue #1655), so it counts in that deck's
 * stats: the deck the run was signed with, kept through an edit, replaced by a loaded deck (a hero switch: `hero-switch.test.ts`).
 */
import { describe, expect, test } from "vitest";
import { campaignDefinitionOf, type CorePlayer } from "@mc/cards";
import { deckId, type Deck } from "@mc/content";
import type { CampaignChoiceAnswer } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { projectedCampaignRecord } from "../live/campaign-room.js";
import { preconDecks } from "../view/deck-list-model.js";
import { CampaignService } from "./campaign-service.js";
import { seatDeckSourceOf, withSeatDeckSource } from "./seat-deck-source.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const precon = (id: string): Deck => preconDecks(POOL_VERSION).find((deck) => (deck.id as string).includes(id))!;
const hawkeye: Deck = {
  ...precon("hawkeye"),
  id: deckId("deck-1"),
  name: "Quiver",
  source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
};
const spiderWoman = precon("spider-woman");
const starterId = (deck: Deck): string => (deck.source.kind === "precon" ? (deck.source.starterDeckId as string) : "");

const service = (): CampaignService =>
  new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    now: () => 1_000,
    newId: () => "run-1",
  });

const signed = (campaigns: CampaignService): Promise<CampaignRecord> =>
  campaigns.start({
    campaignId: "trors",
    seats: [hawkeye, spiderWoman].map((deck) => ({ identityCardId: deck.identityCardId, deck })),
    poolVersion: POOL_VERSION,
    seed: 7,
  });

/** The decks the next issue's seats name. */
async function played(campaigns: CampaignService, record: CampaignRecord): Promise<(string | undefined)[][]> {
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 48; guard++) {
    const result = await campaigns.compose(record, answers);
    if (result.kind === "done")
      return campaigns
        .launchConfig(result.record)
        .players.map((player: CorePlayer) =>
          "starterDeckId" in player ? [] : [player.deckId, player.deckName].filter((part) => part !== undefined),
        );
    const { choice } = result;
    answers.push({
      instructionId: choice.instructionId,
      slot: choice.slot,
      seatNumber: choice.seatNumber,
      picked: choice.options.slice(0, choice.count),
    });
  }
  throw new Error("the issue never composed");
}

describe("the deck a campaign seat plays", () => {
  test("a saved deck goes by its id and name, a precon by its starter deck id", async () => {
    expect(campaignDefinitionOf("trors")).toBeDefined();
    const campaigns = service();
    expect(await played(campaigns, await signed(campaigns))).toEqual([["deck-1", "Quiver"], [starterId(spiderWoman)]]);
  });

  test("an edit between games is still that deck; a deck loaded over it is the loaded one", async () => {
    const campaigns = service();
    const edited = await campaigns.setSeatDeck(await signed(campaigns), 1, { ...hawkeye, aspects: ["justice"] });
    expect(edited.seatDecks?.["1"]).toEqual({ deckId: "deck-1", deckName: "Quiver" });
    const other = { ...hawkeye, id: deckId("deck-2"), name: "Trick shots" };
    const loaded = await campaigns.setSeatDeck(edited, 1, other, [], undefined, seatDeckSourceOf(other));
    expect(await played(campaigns, loaded)).toEqual([["deck-2", "Trick shots"], [starterId(spiderWoman)]]);
    expect((await campaigns.load(loaded.id))?.seatDecks).toEqual(loaded.seatDecks);
  });

  test("a run from before decks were recorded plays with none named", async () => {
    const campaigns = service();
    const { seatDecks: _none, ...old } = await signed(campaigns);
    expect(await played(campaigns, await campaigns.storage.put(old))).toEqual([[], []]);
  });

  test("null forgets a seat's deck, undefined leaves it", async () => {
    const record = await signed(service());
    expect(withSeatDeckSource(record, 1, undefined)).toBe(record);
    const one = withSeatDeckSource(record, 1, null);
    expect(Object.keys(one.seatDecks ?? {})).toEqual(["2"]);
    expect("seatDecks" in withSeatDeckSource(one, 2, null)).toBe(false);
  });

  test("the copy other players hold names no deck its owner typed", async () => {
    const copy = projectedCampaignRecord(await signed(service()));
    expect(copy.seatDecks).toEqual({ "1": { deckId: "deck-1" }, "2": { deckId: starterId(spiderWoman) } });
  });
});
