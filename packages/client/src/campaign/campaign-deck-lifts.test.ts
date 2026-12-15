/**
 * A campaign game records each seat's deck builder lifts at launch (issue #1443 §1): the player's own pack settings,
 * cut to the seat's deck, in `PlayerSetup.deckLifts`. A run with no such setting launches as it always did.
 */
import { describe, expect, test } from "vitest";
import type { CampaignChoiceAnswer, DeckLiftSettings } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { preconDecks } from "../view/deck-list-model.js";
import { CampaignService } from "./campaign-service.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const deckNamed = (id: string) => preconDecks(POOL_VERSION).find((deck) => (deck.id as string).includes(id))!;
const ROSTER = [deckNamed("groot"), deckNamed("rocket")].map((deck) => ({ identityCardId: deck.identityCardId, deck }));
/** A card the first seat's deck holds, standing in for a pack's Team-Up card the seat plays. */
const LIFTED = ROSTER[0]!.deck.cards.find((line) => POOL[line.cardId as string]?.type === "event")!.cardId as string;

const liftingPack = {
  id: "fan-ff",
  name: "FF",
  version: "1.0.0",
  requires: [],
  decks: [],
  cards: [{ id: LIFTED, type: "event", keywords: [{ name: "teamUp", names: ["A", "B"] }] }],
  settings: [
    {
      id: "open-up",
      kind: "toggle",
      default: false,
      label: "L",
      effect: { kind: "deckBuilderAvailability", lift: ["teamUp"] },
    },
  ],
} as unknown as PackRuntime;

function service(installed: readonly PackRuntime[], on: boolean): CampaignService {
  return new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    installedPacks: () => installed,
    settingValuesOf: () => ({ "open-up": on }),
    now: () => 1_000,
    newId: () => "run-1",
  });
}

async function launched(campaigns: CampaignService) {
  let record: CampaignRecord = await campaigns.start({
    campaignId: "trors",
    seats: ROSTER,
    poolVersion: POOL_VERSION,
    seed: 7,
  });
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 48; guard++) {
    const result = await campaigns.compose(record, answers);
    if (result.kind === "done") {
      record = result.record;
      break;
    }
    const { choice } = result;
    answers.push({
      instructionId: choice.instructionId,
      slot: choice.slot,
      seatNumber: choice.seatNumber,
      picked: choice.options.slice(0, choice.count),
    });
  }
  return campaigns.launchConfig(record).players as readonly { deckLifts?: DeckLiftSettings }[];
}

describe("campaign launch records the player's deck builder lifts per seat", () => {
  test("a setting that is on lifts for the seat that holds the card, and {} for the other", async () => {
    const players = await launched(service([liftingPack], true));
    expect(players[0]!.deckLifts).toEqual({ on: { [LIFTED]: ["teamUp"] } });
    expect(players[1]!.deckLifts).toEqual({});
  });

  test("a setting that is off is recorded as the warning side", async () => {
    const players = await launched(service([liftingPack], false));
    expect(players[0]!.deckLifts).toEqual({ off: { [LIFTED]: ["teamUp"] } });
  });

  test("with no such setting installed the seats carry nothing", async () => {
    const players = await launched(service([], true));
    expect(players.every((player) => !("deckLifts" in player))).toBe(true);
  });
});
