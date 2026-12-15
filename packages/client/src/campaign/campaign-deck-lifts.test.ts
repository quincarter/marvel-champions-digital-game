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

function service(
  installed: readonly PackRuntime[],
  on: boolean,
  storage = new MemoryCampaignStorage(),
): CampaignService {
  return new CampaignService({
    storage,
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    installedPacks: () => installed,
    settingValuesOf: () => ({ "open-up": on }),
    now: () => 1_000,
    newId: () => "run-1",
  });
}

async function launched(
  campaigns: CampaignService,
  mine?: (seatNumber: number) => boolean,
  edit?: (record: CampaignRecord) => Promise<CampaignRecord>,
) {
  let record: CampaignRecord = await campaigns.start({
    campaignId: "trors",
    seats: ROSTER,
    poolVersion: POOL_VERSION,
    seed: 7,
  });
  const answers: CampaignChoiceAnswer[] = [];
  if (edit) record = await edit(record);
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
  return campaigns.launchConfig(record, mine).players as readonly { deckLifts?: DeckLiftSettings }[];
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

describe("an online campaign never puts the host's lifts on a guest's seat", () => {
  const ROCKET_LIFTED = ROSTER[1]!.deck.cards.find((line) => POOL[line.cardId as string]?.type === "event")!
    .cardId as string;
  const rocketPack = {
    ...liftingPack,
    cards: [
      ...(liftingPack as unknown as { cards: object[] }).cards,
      { id: ROCKET_LIFTED, type: "event", keywords: [{ name: "teamUp", names: ["A", "B"] }] },
    ],
  } as unknown as PackRuntime;
  const hostOnly = (seat: number) => seat === 1;

  test("host on, guest off: the host's seat reads the live setting, the guest's seat gets none", async () => {
    const players = await launched(service([rocketPack], true), hostOnly);
    expect(players[0]!.deckLifts).toEqual({ on: { [LIFTED]: ["teamUp"] } });
    expect(players[1]!.deckLifts).toEqual({});
  });

  test("guest on, host off: the guest's accepted lifts are played, the host's seat keeps its own off setting", async () => {
    const campaigns = service([rocketPack], false);
    const players = await launched(campaigns, hostOnly, (record) =>
      campaigns.setSeatDeck(record, 2, ROSTER[1]!.deck, [], { on: { [ROCKET_LIFTED]: ["teamUp"] } }),
    );
    expect(players[0]!.deckLifts).toEqual({ off: { [LIFTED]: ["teamUp"] } });
    expect(players[1]!.deckLifts).toEqual({ on: { [ROCKET_LIFTED]: ["teamUp"] } });
  });

  test("a guest who became host plays their own seat under their live setting, whatever was recorded for it", async () => {
    // Host's setting is off now; the seat 2 entry recorded while its holder was a guest says on; this device holds seat 2.
    const campaigns = service([rocketPack], false);
    const players = await launched(
      campaigns,
      (seat) => seat === 2,
      (record) => campaigns.setSeatDeck(record, 2, ROSTER[1]!.deck, [], { on: { [ROCKET_LIFTED]: ["teamUp"] } }),
    );
    expect(players[1]!.deckLifts).toEqual({ off: { [ROCKET_LIFTED]: ["teamUp"] } });
    // And seat 1, now someone else's with no entry, plays with none.
    expect(players[0]!.deckLifts).toEqual({});
  });

  test("a later edit with none clears the seat's recorded lifts", async () => {
    const campaigns = service([rocketPack], false);
    const players = await launched(campaigns, hostOnly, async (record) => {
      const set = await campaigns.setSeatDeck(record, 2, ROSTER[1]!.deck, [], { on: { [ROCKET_LIFTED]: ["teamUp"] } });
      return campaigns.setSeatDeck(set, 2, ROSTER[1]!.deck, [], {});
    });
    expect(players[1]!.deckLifts).toEqual({});
  });
});
