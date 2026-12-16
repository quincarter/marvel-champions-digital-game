import { CORE_DEPS } from "@mc/cards";
import { cardId, glossaryEntry, PLAYABLE_CARDS, type AnyCard } from "@mc/content";
import { activeEncounterDeck, activeVillain, type GameState, type InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { cardIconsInGame, printedCardIcons, type CardIconKind } from "./card-icons.js";
import { rulesGlossaryOf, rulesGlossaryPoolOf } from "./rules-reference.js";

let base: GameState;
let encounterId: InstanceId;
let ampId: InstanceId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  base = store.state.game!;
  encounterId = activeEncounterDeck(base).deck[0]!;
  ampId = activeEncounterDeck(base).deck[1]!;
});

/** The encounter deck's top card reprinted as `printed`, still in the deck (out of play). */
function inDeck(printed: string): GameState {
  const card = PLAYABLE_CARDS.find((c) => c.id === printed)!;
  return {
    ...base,
    cardPool: { ...base.cardPool, [card.id]: card },
    instances: { ...base.instances, [encounterId]: { ...base.instances[encounterId]!, cardId: cardId(printed) } },
  };
}

/** The encounter piles with the card taken out of whichever deck holds it. */
function withoutCard(state: GameState): GameState["encounterDecks"] {
  return Object.fromEntries(
    Object.entries(state.encounterDecks).map(([id, piles]) => [
      id,
      { ...piles, deck: piles.deck.filter((card) => card !== encounterId) },
    ]),
  );
}

/** The same card moved into the villain area as a side scheme in play (the board-model tests' surgery). */
function inPlay(printed: string): GameState {
  const state = inDeck(printed);
  return {
    ...state,
    encounterDecks: withoutCard(state),
    instances: {
      ...state.instances,
      [encounterId]: {
        ...state.instances[encounterId]!,
        threat: 3,
        facedownAs: null,
        attachedTo: null,
        attachments: [],
      },
    },
    villainArea: [...state.villainArea, encounterId],
  } as GameState;
}

/** The card given to the villain as a boost card. */
function asBoost(printed: string): GameState {
  const state = inDeck(printed);
  const villain = activeVillain(state).instanceId;
  return {
    ...state,
    encounterDecks: withoutCard(state),
    instances: {
      ...state.instances,
      [encounterId]: { ...state.instances[encounterId]!, facedownAs: null, faceup: true },
      [villain]: { ...state.instances[villain]!, boostCards: [encounterId] },
    },
  } as GameState;
}

const kinds = (entries: readonly { readonly kind: CardIconKind }[]) => entries.map((e) => e.kind);

describe("card icons", () => {
  test("every icon kind names a glossary entry", () => {
    for (const id of ["acceleration", "amplify", "crisisIcon", "hazardIcon", "boostIcon", "starIcon", "perPlayerIcon"])
      expect(glossaryEntry(id as never), id).toBeDefined();
  });

  test("a side scheme in play: its hazard counts now, its boost icons don't (Breakin' & Takin')", () => {
    const icons = cardIconsInGame(inPlay("01107"), CORE_DEPS, encounterId);
    expect(kinds(icons)).toEqual(["hazard", "boost"]);
    const [hazard, boost] = icons;
    expect(hazard).toMatchObject({ glyph: "h", glossaryId: "hazardIcon", count: 1, appliesNow: true });
    expect(hazard!.name).toBe("Hazard icon");
    expect(hazard!.note).toBe("Counts now: deals 1 extra encounter card in each villain phase.");
    expect(hazard!.definition).toMatch(/not one per player/);
    expect(hazard!.cite).toBe("RRG 1.8 p. 21");
    expect(boost).toMatchObject({ count: 2, appliesNow: false, label: "Boost icon ×2" });
    expect(boost!.note).toMatch(/add to an activation only when this card is turned face up as a boost card/);
  });

  test("a crisis icon in play says player cards can't remove threat (Crowd Control)", () => {
    const [crisis] = cardIconsInGame(inPlay("01108"), CORE_DEPS, encounterId);
    expect(crisis).toMatchObject({ kind: "crisis", glyph: "c", appliesNow: true });
    expect(crisis!.note).toMatch(/player cards can't remove threat from the main scheme/);
  });

  test("the same card in the deck: listed, with why it doesn't count", () => {
    const [hazard] = cardIconsInGame(inDeck("01107"), CORE_DEPS, encounterId);
    expect(hazard).toMatchObject({ kind: "hazard", count: 1, appliesNow: false });
    expect(hazard!.note).toBe("Doesn't count right now: it only counts while this card is in play.");
  });

  test("a blanked card in play keeps its icon on the list, not counting", () => {
    const state = inPlay("01108");
    const blanked: GameState = {
      ...state,
      lastingEffects: [
        ...state.lastingEffects,
        { id: "test-blank", kind: "blankTextBox", targets: [encounterId], duration: { kind: "endOfRound" } },
      ],
    };
    const [crisis] = cardIconsInGame(blanked, CORE_DEPS, encounterId);
    expect(crisis).toMatchObject({ kind: "crisis", appliesNow: false });
    expect(crisis!.note).toMatch(/blanked/);
  });

  test("as a boost card its boost icons count now", () => {
    const icons = cardIconsInGame(asBoost("01107"), CORE_DEPS, encounterId);
    const boost = icons.find((e) => e.kind === "boost")!;
    expect(boost).toMatchObject({ count: 2, appliesNow: true });
    expect(boost.note).toBe(
      "Counts now: this is a boost card, so its 2 boost icons add to this activation unless an effect ignores them.",
    );
    // Its hazard icon is printed, but a boost card is not in play.
    expect(icons.find((e) => e.kind === "hazard")).toMatchObject({ appliesNow: false });
  });

  test("a boost card not yet turned face up says nothing counts", () => {
    const state = asBoost("01107");
    const facedown = {
      ...state,
      instances: { ...state.instances, [encounterId]: { ...state.instances[encounterId]!, faceup: false } },
    } as GameState;
    expect(cardIconsInGame(facedown, CORE_DEPS, encounterId).find((e) => e.kind === "boost")).toMatchObject({
      appliesNow: false,
    });
  });

  test("each amplify icon in play adds a boost icon to a boost card, as the engine counts it", () => {
    const amplifier = PLAYABLE_CARDS.find(
      (card) => "amplifyIcons" in card && (card.amplifyIcons ?? 0) > 0 && card.type === "side_scheme",
    )!;
    const state = asBoost("01107");
    const withAmplify = {
      ...state,
      cardPool: { ...state.cardPool, [amplifier.id]: amplifier },
      instances: { ...state.instances, [ampId]: { ...state.instances[ampId]!, cardId: cardId(amplifier.id) } },
      villainArea: [...state.villainArea, ampId],
    } as GameState;
    const amplify = (amplifier as { amplifyIcons: number }).amplifyIcons;
    expect(cardIconsInGame(withAmplify, CORE_DEPS, encounterId).find((e) => e.kind === "boost")).toMatchObject({
      count: 2 + amplify,
      appliesNow: true,
    });
  });

  test("a boost star is told apart from boost icons, and only applies as a boost card", () => {
    const starred = PLAYABLE_CARDS.find(
      (card): card is AnyCard => "starIcon" in card && card.starIcon === true && card.type === "treachery",
    )!;
    const inTheDeck = cardIconsInGame(inDeck(starred.id), CORE_DEPS, encounterId).find((e) => e.kind === "boostStar")!;
    expect(inTheDeck).toMatchObject({ glyph: "s", glossaryId: "starIcon", appliesNow: false });
    expect(inTheDeck.note).toMatch(/Boost ability only resolves/);
    const boosting = cardIconsInGame(asBoost(starred.id), CORE_DEPS, encounterId).find((e) => e.kind === "boostStar")!;
    expect(boosting).toMatchObject({ appliesNow: true });
    expect(boosting.note).toMatch(/The star itself adds nothing/);
  });

  test("a per player value says what it comes to with the players who started", () => {
    const sideScheme = PLAYABLE_CARDS.find(
      (card): card is Extract<AnyCard, { type: "side_scheme" }> =>
        card.type === "side_scheme" && card.startingThreat.perPlayer > 0 && card.startingThreat.base === 0,
    )!;
    const perPlayer = cardIconsInGame(inPlay(sideScheme.id), CORE_DEPS, encounterId).find(
      (e) => e.kind === "perPlayer",
    );
    expect(perPlayer).toMatchObject({ glyph: "t", appliesNow: true });
    const rate = sideScheme.startingThreat.perPlayer;
    expect(perPlayer!.note).toBe(`Starting threat: ${rate} per player, ${rate} with 1 player.`);
    // The players who started, not the ones left (RRG 1.8 "Per Player Icon", p. 32).
    const two = { ...inPlay(sideScheme.id), startingPlayerCount: 2 } as GameState;
    const twoNote = cardIconsInGame(two, CORE_DEPS, encounterId).find((e) => e.kind === "perPlayer")!.note;
    expect(twoNote).toBe(`Starting threat: ${rate} per player, ${rate * 2} with 2 players.`);
  });

  test("with no game, a card lists its printed icons and no context line", () => {
    const card = PLAYABLE_CARDS.find((c) => c.id === "01107")!;
    const icons = printedCardIcons(card);
    expect(kinds(icons)).toEqual(["hazard", "boost"]);
    expect(icons.every((e) => e.appliesNow === null && e.note === null)).toBe(true);
  });

  test("a card that prints no icons lists none", () => {
    const event = PLAYABLE_CARDS.find((card) => card.type === "event")!;
    expect(printedCardIcons(event)).toEqual([]);
  });
});

describe("icon entries in the Rules glossary", () => {
  test("an icon on the table is listed with the card that shows it, once, with its glyph", () => {
    const state = inPlay("01107");
    const onTable = rulesGlossaryOf(state, CORE_DEPS).filter((entry) => entry.id === "hazardIcon");
    expect(onTable).toHaveLength(1);
    expect(onTable[0]!).toMatchObject({ displayName: "Hazard icon", glyph: "h" });
    expect(onTable[0]!.cardRefs.map((ref) => ref.instanceId)).toEqual([encounterId]);
    const everything = rulesGlossaryOf(state, CORE_DEPS, "", { includeConcepts: true });
    expect(everything.filter((entry) => entry.id === "hazardIcon")).toHaveLength(1);
  });

  test("an icon not on the table is not in the table's list", () => {
    expect(rulesGlossaryOf(inDeck("01107"), CORE_DEPS).some((entry) => entry.id === "hazardIcon")).toBe(false);
  });

  test("searching for an icon by name finds it in every rule", () => {
    expect(rulesGlossaryPoolOf([], "hazard")[0]).toMatchObject({ id: "hazardIcon", glyph: "h" });
    expect(rulesGlossaryPoolOf([], "crisis")[0]).toMatchObject({ id: "crisisIcon", glyph: "c" });
  });
});
