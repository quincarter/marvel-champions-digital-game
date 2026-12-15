/**
 * Set up the table's Deal gate for a mod checklist's switched-off cards (issue #1443): the dealt deck is judged only when a
 * seat holds a switched-off card, and then under the seat's deck builder lifts, as `withLoadedPacks` deals it. A pack that
 * only lifts a limit never blocks Deal.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { CORE_STARTER_DECKS, deckFromStarterDeck, trait, type AnyCard, type Deck, type PackSetting } from "@mc/content";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { setLoadedPacks } from "../../packs/pack-registry.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import { initialSetupDraft } from "../../view/setup-draft.js";
import { tableModelOf } from "./model.js";

vi.mock("../../session.js", async () => {
  const { defaultSettings } = await import("../../settings.js");
  const settings = defaultSettings();
  return { appSession: () => ({ settings }) };
});

const TEAM_UP = "x.fan-ff.team-up";
const SWITCHED_OFF = "x.fan-ff.brainstorm";
const basic = POOL_CARDS.find((card) => card.type === "event" && (card as { aspect?: string }).aspect === "basic")!;
const ally = { ...POOL_CARDS.find((card) => card.type === "ally")!, aspect: "basic" } as unknown as AnyCard;
const teamUpEvent = {
  ...basic,
  id: TEAM_UP,
  name: "Light It Up",
  setCode: "x.fan-ff",
  keywords: [{ name: "teamUp", names: ["Human Torch", "The Thing"] }],
} as unknown as AnyCard;
const switchedOffAlly = {
  ...ally,
  id: SWITCHED_OFF,
  name: "Brainstorm",
  setCode: "x.fan-ff",
  playRestrictions: { requiresIdentityTrait: trait("FANTASTIC FOUR") },
} as unknown as AnyCard;
// Lifting on by default; the checklist's one option off by default, so Brainstorm is switched off with nothing saved.
const LIFTING = {
  id: "open-up",
  kind: "toggle",
  default: true,
  label: "L",
  effect: { kind: "deckBuilderAvailability", lift: ["teamUp", "identityTrait"] },
} as PackSetting;
const CHECKLIST = {
  id: "cards",
  kind: "checklist",
  label: "Cards",
  effect: { kind: "houseRuleScope" },
  options: [{ value: "bs", label: "Brainstorm", default: false, scope: { cards: [SWITCHED_OFF] } }],
} as PackSetting;
const pack = {
  id: "fan-ff",
  version: "1.0.0",
  name: "Fan FF",
  requires: [],
  settings: [LIFTING, CHECKLIST],
  cards: [teamUpEvent, switchedOffAlly],
  decks: [],
  abilities: {},
} as unknown as PackRuntime;

const spiderMan = CORE_STARTER_DECKS.find((deck) => deck.identityCardId === "01001a")!;
function built(id: string, edit: (cards: Deck["cards"]) => Deck["cards"]): Deck {
  const base = deckFromStarterDeck(spiderMan, POOL_VERSION);
  return { ...base, id: id as never, name: id, source: { kind: "userBuilt" } as never, cards: edit(base.cards) };
}
const modelFor = (deck: Deck) =>
  tableModelOf(initialSetupDraft({ scenarioId: "rhino", seatDeckId: deck.id as string, seed: 1 }), [deck]);

afterEach(() => setLoadedPacks([]));

describe("Set up the table's Deal gate for switched-off cards", () => {
  it("a lifted deck with no switched-off card deals", () => {
    setLoadedPacks([pack]);
    const deck = built("lifted", (cards) => [...cards, { cardId: TEAM_UP as never, quantity: 1 }]);
    const model = modelFor(deck);
    expect(model.players).toHaveLength(1);
    expect(model.dealBlocked).toBeNull();
  });

  it("a lifted deck that also holds a switched-off card is judged under its lifts and deals", () => {
    setLoadedPacks([pack]);
    const deck = built("both", (cards) => [
      ...cards,
      { cardId: TEAM_UP as never, quantity: 1 },
      { cardId: SWITCHED_OFF as never, quantity: 1 },
    ]);
    expect(modelFor(deck).dealBlocked).toBeNull();
  });

  it("a held switched-off card that leaves the deck short blocks Deal, naming the card", () => {
    setLoadedPacks([pack]);
    // 40 as built (one card swapped for the switched-off one), 39 as dealt.
    const deck = built("short", (cards) => [
      ...cards
        .map((line, i) => (i === 0 ? { ...line, quantity: line.quantity - 1 } : line))
        .filter((l) => l.quantity > 0),
      { cardId: SWITCHED_OFF as never, quantity: 1 },
    ]);
    const blocked = modelFor(deck).dealBlocked;
    expect(blocked).toContain("Brainstorm");
    expect(blocked).toMatch(/39/);
  });
});
