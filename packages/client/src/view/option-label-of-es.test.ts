/**
 * The choice sheet's option labels in Spanish (#1560, #1574 review): `optionLabelOf` is what the sheet draws for every
 * option, so an engine label worded around a card (a card or ability option) is translated there too, while an option
 * that is only a card's name keeps it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardId } from "@mc/content";
import { displayNameOf, type GameState, type InstanceId } from "@mc/engine";
import { CARDS_BY_ID } from "../content/pool.js";
import { setArtLanguage } from "../art/art-source.js";
import { heroPackGame } from "./hero-pack-fixture.js";
import { optionLabelOf } from "./names.js";

beforeEach(() => vi.stubGlobal("__CARD_LANGS__", "en,es"));
afterEach(() => {
  setArtLanguage("en");
  vi.unstubAllGlobals();
});

describe("the choice sheet's option labels in Spanish", () => {
  const game = heroPackGame("hercules");
  const villain = game.villains[0]!.instanceId as InstanceId;
  const name = displayNameOf(game, villain);
  const card = (label: string) => ({ label, ref: { kind: "card", instanceId: villain } });

  it("translates a card option the engine words around the card, and keeps a bare card name", () => {
    setArtLanguage("es");
    expect(optionLabelOf(game, card(`Resolve ${name}'s boost cards first`))).toBe(
      `Resuelve primero las cartas de Aumento de ${name}`,
    );
    expect(optionLabelOf(game, card(`${name}: Surge`))).toBe(`${name}: Oleada`);
    expect(optionLabelOf(game, card(`${name} (take 2 damage)`))).toBe(`${name} (sufre 2 de Daño)`);
    expect(optionLabelOf(game, card(name))).toBe(name);
  });

  it("translates an ability option whose label is not the printed ability name", () => {
    setArtLanguage("es");
    const thwart = { label: "Thwart", ref: { kind: "ability", instanceId: villain, abilityId: "none.basic" } };
    expect(optionLabelOf(game, thwart)).toBe("Intervención");
    expect(optionLabelOf(game, { label: "Surge", ref: { kind: "card", instanceId: villain } })).toBe("Oleada");
  });

  it("keeps the engine's English in English", () => {
    expect(optionLabelOf(game, card(`${name}: Surge`))).toBe(`${name}: Surge`);
  });

  /** The game with the first card of the seat's deck relabelled as `code` (a card named like a keyword). */
  const withCard = (code: string): { state: GameState; id: InstanceId } => {
    const id = game.players[0]!.deck[0]!;
    const state = {
      ...game,
      cardPool: { ...game.cardPool, [code]: CARDS_BY_ID.get(code)! },
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: cardId(code) } },
    } as GameState;
    return { state, id };
  };

  it("a card named like a keyword keeps its name: the ally Surge and the event Teamwork", () => {
    for (const [code, name] of [
      ["49033", "Surge"],
      ["33017", "Teamwork"],
    ] as const) {
      const { state, id } = withCard(code);
      const option = { label: name, ref: { kind: "card", instanceId: id } };
      const english = optionLabelOf(state, option);
      expect(english, code).toContain(name);
      setArtLanguage("es");
      expect(optionLabelOf(state, option), code).toBe(english);
      setArtLanguage("en");
    }
    // The encounter keyword option, worded around no card name, still reads in Spanish.
    setArtLanguage("es");
    expect(optionLabelOf(game, { label: "Surge", ref: { kind: "none" } })).toBe("Oleada");
    expect(optionLabelOf(game, { label: "Teamwork", ref: { kind: "none" } })).toBe("Trabajo en equipo");
  });
});
