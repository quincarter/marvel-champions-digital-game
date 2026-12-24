/**
 * Issue #1679: the store keeps the last game after it ends, with the packs it was played with. A sheet a picker opens
 * reads what is installed now; a sheet over the table reads the game's own cards and encounter sets.
 */
import { expect, test, vi } from "vitest";
import type { AnyCard, CardId } from "@mc/content";

const game = vi.hoisted(() => ({ cards: new Map<string, unknown>(), sets: [] as unknown[] }));
const session = { store: { state: { config: null, game: null } as Record<string, unknown> } };
vi.mock("../../session.js", () => ({ appSession: () => session }));
vi.mock("../../content/game-deps.js", async (original) => ({
  ...(await original<typeof import("../../content/game-deps.js")>()),
  gameCardsById: () => game.cards,
  gameEncounterSets: () => game.sets,
}));

const { currentCardsById } = await import("../../content/pool.js");
const { CORE_DEPS, coreScenario } = await import("@mc/cards");
const { createGame } = await import("@mc/engine");
const { linkedChipsOf, namedChipsOf } = await import("./chips.js");
const { modelOf } = await import("./subject.js");

const installed = currentCardsById();
/** A card that brings another with it, for the deck builder's chips. */
const [bringer, brought] = (() => {
  for (const card of installed.values()) {
    const first = linkedChipsOf(card)?.brings[0];
    if (first) return [card, installed.get(first.cardId)!] as const;
  }
  throw new Error("no linked card in the pool");
})();
const safehouse = installed.get("40191a")! as AnyCard & { text: { current: string } };
const sheet = (cardId: string, fromGame?: true) => ({
  instanceId: null,
  card: { cardId: cardId as CardId, face: { kind: "front" } as const, ...(fromGame ? { fromGame } : {}) },
  reference: undefined,
  sideStep: 0,
});

const dealt = createGame(
  coreScenario("rhino", { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 1 }),
  CORE_DEPS,
);
if (!dealt.ok) throw new Error("no game");
session.store.state.game = dealt.state;
game.cards = new Map<string, unknown>([
  ...installed,
  [
    safehouse.id,
    {
      ...safehouse,
      name: "Older Safehouse",
      text: { ...safehouse.text, current: "Modular encounter sets: Packed Lair. Put the Safehouse support into play." },
    },
  ],
  ["pack-lair", { ...installed.get("40197")!, id: "pack-lair", name: "Packed Lair" }],
  ["pack-link", { ...brought, id: "pack-link", name: "Gone Card" }],
]);
game.sets = [{ id: "packed-lair", name: "Packed Lair" }];

test("a picker's sheet shows the installed card, and one over the table the game's", () => {
  expect(modelOf(sheet(safehouse.id), null)!.name).toBe(safehouse.name);
  expect(modelOf(sheet(safehouse.id, true), null)!.name).toBe("Older Safehouse");
});

test("the deck builder's linked cards leave out a card only the last game had", () => {
  const { brings, broughtBy } = linkedChipsOf(bringer)!;
  expect([...brings, ...broughtBy].map((chip) => chip.cardId)).not.toContain("pack-link");
});

test("a set of the game's own pack is no card, though a card there shares its name", () => {
  const names = (subject: ReturnType<typeof sheet>) =>
    namedChipsOf(subject, modelOf(subject, null)!).map((chip) => chip.name);
  expect(names(sheet(safehouse.id, true))).toContain("Safehouse");
  expect(names(sheet(safehouse.id, true))).not.toContain("Packed Lair");
});
