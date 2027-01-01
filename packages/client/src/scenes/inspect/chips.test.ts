/** Issue #1679: a chip for a villain's side carries the side's name and opens that side. */
import { describe, expect, test, vi } from "vitest";
import { createGame } from "@mc/engine";
import { CORE_DEPS, coreScenario } from "@mc/cards";
import type { CardId } from "@mc/content";

const session = { store: { state: { config: null, game: null } as Record<string, unknown> } };
vi.mock("../../session.js", () => ({ appSession: () => session }));

const { currentCardsById } = await import("../../content/pool.js");
const { setArtLanguage } = await import("../../art/art-source.js");
const { loadCardText, localizedLabelOf } = await import("../../view/card-text.js");
const { namedChipOf, namedChipsOf, villainSideNamed } = await import("./chips.js");
const { modelOf } = await import("./subject.js");
const { stillShows } = await import("./opening.js");

const cards = currentCardsById();
/** The villain printed as Norman Osborn on one side and Green Goblin on the other. */
const goblin = [...cards.values()].find(
  (card) => card.type === "villain" && card.sides.some((side) => side.name === "Green Goblin") && card.sides.length > 1,
)!;
const names = goblin.type === "villain" ? goblin.sides.map((side) => side.name) : [];

describe("a villain side's chip", () => {
  test("is labelled with the side the text names and says which side that is", () => {
    for (const [side, name] of names.entries())
      expect(namedChipOf({ card: goblin, back: false, name })).toEqual({ cardId: goblin.id, side, name });
  });

  test("a name no side has, or a card with one side, is the card's own chip", () => {
    expect(villainSideNamed(goblin, "Safehouse")).toBeNull();
    const rhino = cards.get("01094")!;
    expect(villainSideNamed(rhino, "Rhino")).toBeNull();
    expect(namedChipOf({ card: rhino, back: false, name: "Rhino" })).toEqual({
      cardId: "01094",
      name: localizedLabelOf(rhino, "en"),
    });
  });

  test("has the side's own Spanish name", async () => {
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    await loadCardText("es");
    setArtLanguage("es");
    const labels = names.map((name) => namedChipOf({ card: goblin, back: false, name }).name);
    setArtLanguage("en");
    vi.unstubAllGlobals();
    // Norman Osborn keeps his name; the Goblin's side has its Spanish one, not the card's.
    expect(labels).toEqual(["Norman Osborn", "Duende Verde"]);
  });
});

describe("named chips over a game", () => {
  /** A game where an upgrade naming "Wakanda Forever!" can be read and one printing of that event is in play. */
  function wakanda(faceup: boolean) {
    const setup = coreScenario("rhino", {
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 1679,
      difficulty: "standard",
      modularSetIds: [],
    } as never);
    const created = createGame({ ...setup, requireLegalDecks: false }, CORE_DEPS);
    if (!created.ok) throw new Error(created.error.message);
    const state = created.state;
    const player = state.players[0]!;
    const id = player.deck[0]!;
    return {
      ...state,
      cardPool: { ...state.cardPool, "01043b": cards.get("01043b")! },
      instances: {
        ...state.instances,
        [id]: {
          ...state.instances[id]!,
          cardId: "01043b" as CardId,
          faceup,
          // Facedown as a Drone: in play as something else, so not even its owner may look at it.
          facedownAs: faceup ? null : ({ kind: "minion" } as never),
        },
      },
      players: [{ ...player, deck: player.deck.slice(1), playArea: [...player.playArea, id] }],
    };
  }

  const chipIn = (game: unknown, fromGame: boolean): string | undefined => {
    session.store.state = { config: null, game };
    const subject = {
      instanceId: null,
      card: {
        cardId: "01046" as CardId,
        face: { kind: "front" } as const,
        ...(fromGame ? { fromGame: true as const } : {}),
      },
      reference: undefined,
      sideStep: 0,
    };
    return namedChipsOf(subject, modelOf(subject, null)!).find((chip) => chip.name === "Wakanda Forever!")?.cardId;
  };

  test("a name means the printing in play, and only over the game", () => {
    expect(chipIn(wakanda(true), true)).toBe("01043b");
    expect(chipIn(wakanda(true), false)).toBe("01043a");
  });

  test("a facedown card in play says nothing about which printing it is", () => {
    expect(chipIn(wakanda(false), true)).toBe("01043a");
  });

  test("a card turned facedown since is not one a chip goes back to (stillShows)", () => {
    const visit = (game: ReturnType<typeof wakanda>) => {
      const instanceId = game.players[0]!.playArea.at(-1)!;
      return {
        subject: { instanceId, card: undefined, reference: undefined, sideStep: 0 },
        cardId: "01043b",
        siblings: [],
        follows: null,
        deckCopies: null,
      };
    };
    const up = wakanda(true);
    const down = wakanda(false);
    expect(stillShows(visit(up), "01043b", up, () => undefined)).toBe(true);
    expect(stillShows(visit(down), "01043b", down, () => undefined)).toBe(false);
    expect(stillShows(visit(up), "01043a", up, () => undefined)).toBe(false);
  });

  test("a villain in play: its chip hovers the stage that pressing it opens", () => {
    const state = wakanda(true);
    const villain = state.villains[0]!;
    const rhino = cards.get("01094")!;
    const on = { ...state, villains: [{ ...villain, stageIndex: 1 }] };
    expect(namedChipOf({ card: rhino, back: false, name: "Rhino" }, on as typeof state)).toMatchObject({
      cardId: "01094",
      shows: { sideIndex: 0, stageIndex: 1 },
    });
  });
});
