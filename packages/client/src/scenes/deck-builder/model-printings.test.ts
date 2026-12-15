import { t } from "../../i18n/translate.js";
import { describe, expect, test } from "vitest";
import { cardId, trait, type HeroIdentityCard } from "@mc/content";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { identityOptions, newDeck, setIdentityPrinting } from "../../view/deck-builder-model.js";
import { BuilderState } from "./builder-state.js";
import type { ModelEnv } from "./model-env.js";
import { printingPickerModel } from "./model-printings.js";

const hero = identityOptions(POOL_CARDS)[0]!;
const withPrinting: HeroIdentityCard = {
  ...hero,
  alternatePrintings: [
    { id: cardId("x.t.1g"), name: "Guardian", hp: 12, hero: { thw: 3, traits: [trait("avenger"), trait("guardian")] } },
  ],
};
const env = {
  heroPicture: (_identity: HeroIdentityCard, printing?: string) => ({ src: printing ?? "main" }),
} as ModelEnv;

function stateFor(identity: HeroIdentityCard): BuilderState {
  const state = new BuilderState();
  state.identity = identity;
  state.deck = newDeck(identity, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
  return state;
}

describe("the identity printing picker's model (issue #1186)", () => {
  test("is absent for an identity with no alternate printings", () => {
    const state = stateFor(hero);
    expect(printingPickerModel(state, state.deck!, env)).toBeNull();
  });

  test("lists the main printing then each alternate with its own stats, traits and hero face picture", () => {
    const state = stateFor(withPrinting);
    const model = printingPickerModel(state, state.deck!, env)!;
    expect(model.options.map((option) => option.id)).toEqual([null, "x.t.1g"]);
    const [main, guardian] = model.options;
    expect(main).toMatchObject({ selected: true, picture: { src: "main" } });
    expect(guardian).toMatchObject({
      name: "Guardian",
      selected: false,
      picture: { src: "x.t.1g" },
      traits: "Avenger, Guardian",
    });
    expect(guardian!.stats).toContain("THW 3");
    expect(guardian!.stats).toContain("HP 12");
    expect(main!.stats).toContain(`HP ${hero.hp}`);
  });

  test("shows the alter-ego traits of a printing that changes only those (Lost Traits, issue #1443)", () => {
    const identity: HeroIdentityCard = {
      ...hero,
      alternatePrintings: [
        {
          id: cardId("x.lt.1"),
          name: "Lost Traits",
          alterEgo: { id: cardId("x.lt.1b"), traits: [...hero.alterEgo.traits, trait("tester")] },
        },
      ],
    };
    const state = stateFor(identity);
    const [main, lost] = printingPickerModel(state, state.deck!, env)!.options;
    expect(main!.traits).not.toContain("Tester");
    expect(lost!.traits).toContain("Alter-ego:");
    expect(lost!.traits).toContain("Tester");
    expect(lost!.traits).not.toBe(main!.traits);
  });

  test("marks the printing the deck saved, and locks the choice in a frozen campaign deck", () => {
    const state = stateFor(withPrinting);
    state.deck = setIdentityPrinting(state.deck!, cardId("x.t.1g"));
    state.campaignModel = { editingDisabled: true } as BuilderState["campaignModel"];
    const model = printingPickerModel(state, state.deck, env)!;
    expect(model.options.map((option) => option.selected)).toEqual([false, true]);
    expect(model.disabled).not.toBeNull();
  });

  test("locks the choice while editing a seat's campaign deck, but not on a hero switch", () => {
    const state = stateFor(withPrinting);
    state.campaign = { seatNumber: 1 } as BuilderState["campaign"];
    expect(printingPickerModel(state, state.deck!, env)!.disabled).toBe(t("deckBuilder.printingCampaignLocked"));
    state.campaign = { seatNumber: 1, switchTo: "x" } as BuilderState["campaign"];
    expect(printingPickerModel(state, state.deck!, env)!.disabled).toBeNull();
  });
});

describe("setIdentityPrinting", () => {
  const deck = newDeck(withPrinting, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
  test("saves the choice, omits it for the main printing, and returns the same deck when nothing changes", () => {
    const chosen = setIdentityPrinting(deck, cardId("x.t.1g"));
    expect(chosen.identityPrinting).toBe("x.t.1g");
    expect(setIdentityPrinting(chosen, cardId("x.t.1g"))).toBe(chosen);
    const back = setIdentityPrinting(chosen, null);
    expect("identityPrinting" in back).toBe(false);
    expect(setIdentityPrinting(deck, null)).toBe(deck);
  });
});
