import { alterEgoAction, heroAction, thwartAScheme } from "@mc/cards";
import { abilityTest } from "./ability-test.js";
import { tinyPack } from "./fixtures/load.js";
import type { PackInput } from "./validate.js";

/**
 * Seats from more than one pack (`extraPacks`): a test of the tiny pack (pack A: Test Hero / Test Person, and Test
 * Rally, a Hero Action event, "Remove 2 threat from a scheme") seats a hero from another pack (pack B: Other Hero /
 * Other Person, and Other Plan, an Alter-Ego Action event, "Remove 1 threat from a scheme"), in either seat order.
 * RRG 1.8 "Action" (p. 6): an action may be triggered by request during another player's turn; "Hero Action" /
 * "Alter-Ego Action": only in that form.
 */
const packA = await tinyPack();

/** Pack B: the tiny pack's cards and deck renamed to another pack, with its own Alter-Ego Action event. */
const packB: PackInput = (() => {
  const renamed = JSON.parse(
    JSON.stringify({ manifest: packA.manifest, cards: packA.cards, decks: packA.decks })
      .replaceAll("tiny-pack", "other-pack")
      .replaceAll("Test Hero", "Other Hero")
      .replaceAll("Test Person", "Other Person")
      .replaceAll("Test Rally", "Other Plan")
      // Its own obligation and nemesis, so the two seats do not share one.
      .replaceAll('"01165"', '"01175"')
      .replaceAll('"spider_man_nemesis"', '"captain_marvel_nemesis"'),
  ) as Pick<PackInput, "manifest" | "cards" | "decks">;
  const cards = renamed.cards.map((card) =>
    String(card.id) === "x.other-pack.02"
      ? {
          ...card,
          text: { printed: "Alter-Ego Action: Remove 1 threat from a scheme.", current: "" },
          abilities: [{ id: "x.other-pack.02.other-plan-action" }],
        }
      : card,
  ) as PackInput["cards"];
  // Only pack B's own fields: nothing of pack A's (files, printings, scenarios, encounter sets) rides along.
  return {
    manifest: renamed.manifest,
    files: new Map(),
    cards,
    decks: renamed.decks ?? [],
    abilities: { "x.other-pack.02.other-plan-action": alterEgoAction({ label: "thwart" }, thwartAScheme(1)) },
  };
})();

/** Pack B with a printing of pack A's identity (Test Hero), under pack B's own code, with its own Hero Action. */
const packBPrintingOfA: PackInput = {
  ...packB,
  printings: [
    {
      identityCardId: "x.tiny-pack.01a",
      id: "x.other-pack.10f",
      name: "Future Test",
      hp: 11,
      hero: {
        handSize: 4,
        traits: ["FUTURE FOUNDATION"],
        text: { printed: "Hero Action: Remove 1 threat from a scheme.", current: "" },
        abilities: [{ id: "x.other-pack.10f.lab-work" }],
      },
    },
  ] as unknown as NonNullable<PackInput["printings"]>,
  abilities: { ...packB.abilities, "x.other-pack.10f.lab-work": heroAction({ label: "thwart" }, thwartAScheme(1)) },
};

describe("abilityTest with extraPacks", () => {
  it("seats p2 on a hero from another pack, and each seat's pack ability resolves", () => {
    const t = abilityTest(packA, { extraPacks: [packB], players: [{ hero: "x.other-pack.01a", form: "alterEgo" }] });
    const p2 = t.as("p2");
    expect(String(t.instance(t.identity).cardId)).toBe("x.tiny-pack.01a");
    expect(String(t.instance(p2.identity).cardId)).toBe("x.other-pack.01a");
    expect(t.state.players.map((p) => p.identity.form)).toEqual(["hero", "alterEgo"]);
    t.setThreat(t.mainScheme, 6);

    t.giveResources(1);
    const rally = t.hand("02");
    t.play(rally).answerAll();
    expect(t.threat(t.mainScheme)).toBe(4);

    p2.giveResources(1);
    const plan = p2.hand("x.other-pack.02");
    expect(p2.canPlay(plan), "Alter-Ego Action, by request on p1's turn").toBe(true);
    p2.play(plan).answerAll();
    expect(t.threat(t.mainScheme)).toBe(3);
    expect(p2.zone(plan)).toMatchObject({ kind: "discard", playerId: "p2" });
  });

  it("seats them the other way round: p1 plays the other pack's hero and deck", () => {
    const t = abilityTest(packA, {
      extraPacks: [packB],
      deck: "other-pack-precon",
      form: "alterEgo",
      players: [{ hero: "01a" }],
    });
    const p2 = t.as(2);
    expect(String(t.instance(t.identity).cardId)).toBe("x.other-pack.01a");
    expect(String(t.instance(p2.identity).cardId)).toBe("x.tiny-pack.01a");
    t.setThreat(t.mainScheme, 6);

    t.giveResources(1);
    const plan = t.hand("x.other-pack.02");
    t.play(plan).answerAll();
    expect(t.threat(t.mainScheme)).toBe(5);

    p2.giveResources(1);
    const rally = p2.hand("02");
    p2.play(rally).answerAll();
    expect(t.threat(t.mainScheme)).toBe(3);
  });

  it("an extra pack's form-gated ability follows its seat's form", () => {
    const t = abilityTest(packB, { extraPacks: [packA], players: [{ hero: "x.tiny-pack.01a" }] });
    expect(String(t.instance(t.identity).cardId)).toBe("x.other-pack.01a");
    t.giveResources(1);
    const plan = t.hand("02");
    expect(t.whyNot(plan)?.reason, "hero form: the Alter-Ego Action is not offered").toBe("wrong_form");
    t.setThreat(t.mainScheme, 3);
    t.changeForm();
    expect(t.canPlay(plan)).toBe(true);
    t.play(plan).answerAll();
    expect(t.threat(t.mainScheme)).toBe(2);
  });

  it("seats an extra pack's printing of the tested pack's identity", () => {
    const t = abilityTest(packA, { extraPacks: [packBPrintingOfA], identityPrinting: "x.other-pack.10f" });
    expect(String(t.instance(t.identity).cardId)).toBe("x.tiny-pack.01a");
    expect(t.state.players[0]!.identityPrinting).toBe("x.other-pack.10f");
    t.setThreat(t.mainScheme, 3);
    expect(t.canUse(t.identity, "x.other-pack.10f.lab-work")).toBe(true);
    t.useAbility(t.identity, "x.other-pack.10f.lab-work").answerAll();
    expect(t.threat(t.mainScheme)).toBe(2);
  });

  it("refuses a pack listed twice, and a deck id two packs share", () => {
    expect(() => abilityTest(packA, { extraPacks: [packA] })).toThrow(/pack "tiny-pack" is listed twice/);
    expect(() => abilityTest(packA, { extraPacks: [packB, packB] })).toThrow(/pack "other-pack" is listed twice/);
    const clash: PackInput = {
      ...packB,
      decks: packB.decks!.map((deck) => ({ ...deck, id: "tiny-pack-precon" }) as typeof deck),
    };
    expect(() => abilityTest(packA, { extraPacks: [clash] })).toThrow(/deck "tiny-pack-precon" is in two packs/);
  });

  it("without extraPacks, another pack's hero is unknown, as before", () => {
    expect(() => abilityTest(packA, { players: [{ hero: "x.other-pack.01a" }] })).toThrow(/unknown hero/);
  });
});
