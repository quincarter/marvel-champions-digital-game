/**
 * Decks opened by another screen (Take your seats' Tinkerer, #1558) goes back there: at once after a clean import, after
 * the player has read the skipped lines otherwise (Back then takes the deck), and still after a side trip to the builder
 * or Deck check.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { ScreenHost } from "../../services/screen-host.js";
import { t } from "../../i18n/translate.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import { SCENES } from "../keys.js";
import type { DecksBook } from "./decks-book.js";
import type { DecksSceneData, DecksState } from "./decks-state.js";

const h = vi.hoisted(() => ({ imported: null as ((deckId: string, skipped: number) => void) | null }));
vi.mock("../../session.js", () => ({ deckStorage: () => ({}) }));
vi.mock("./decks-list-model.js", () => ({ deckPicture: () => null, pressDeckChip: () => undefined }));
vi.mock("./decks-import.js", () => ({
  DecksImport: class {
    constructor(_st: unknown, _rebuild: unknown, imported: (deckId: string, skipped: number) => void) {
      h.imported = imported;
    }
  },
}));

const { DecksActions } = await import("./decks-actions.js");

const seats = { key: SCENES.seats, data: { draft: "draft" } };
const option = { deck: { id: "d1", identityCardId: "hero", source: { kind: "saved" } }, seatable: true };
const book = { communityOffers: () => [], deckOptions: () => [option] } as unknown as DecksBook;

function visitDecks(data: DecksSceneData) {
  const left: { key: string; data: unknown }[] = [];
  const screen = {
    alive: () => true,
    leave: (key: string, sent: unknown) => void left.push({ key, data: sent }),
  } as unknown as ScreenHost;
  const st = { data, status: null, selectedDeckId: "d1", paneCard: null } as unknown as DecksState;
  const actions = new DecksActions(screen, st, book, {
    rebuild: () => undefined,
    recount: () => undefined,
    focusKey: () => undefined,
    tabsShown: () => false,
    isActive: () => true,
    later: () => undefined,
  });
  return { st, actions, left };
}

describe("Decks with a way back (#1558)", () => {
  beforeEach(() => void (h.imported = null));

  test("a clean import goes straight back with the new deck", () => {
    const { left } = visitDecks({ returnTo: seats });
    h.imported!("new", 0);
    expect(left).toEqual([{ key: SCENES.seats, data: { draft: "draft", focusDeckId: "new" } }]);
  });

  test("an import that skipped lines stays to show them; Back then takes the deck", () => {
    const { st, actions, left } = visitDecks({ returnTo: seats });
    st.status = { text: "Imported new.\nLine 2 skipped", tone: "success" };
    h.imported!("new", 1);
    expect(left).toEqual([]);
    expect(st.status.text).toBe(`Imported new.\nLine 2 skipped\n${t("decks.import.backToSeat")}`);
    actions.handle({ type: "action", action: "back" });
    expect(left).toEqual([{ key: SCENES.seats, data: { draft: "draft", focusDeckId: "new" } }]);
  });

  test("Decks opened from Title hands nothing on and goes back to Title", () => {
    const { st, actions, left } = visitDecks({});
    h.imported!("new", 0);
    expect(left).toEqual([]);
    expect(st.data.returnDeckId).toBeUndefined();
    actions.handle({ type: "action", action: "back" });
    expect(left.map((l) => l.key)).toEqual([SCENES.title]);
  });

  test("the builder and Deck check come back to Decks still knowing the way back", () => {
    const { actions, left } = visitDecks({ returnTo: seats, returnDeckId: "new" });
    actions.handle({ type: "action", action: "new-deck" });
    actions.handle({ type: "action", action: "stats-edit" });
    actions.handle({ type: "action", action: "stats-check" });
    const [created, edited, checked] = left;
    const trip = { returnTo: seats, returnDeckId: "new" };
    expect((created!.data as DeckBuilderSceneData).returnTo).toEqual({ key: SCENES.decks, data: trip });
    expect((edited!.data as DeckBuilderSceneData).returnTo).toEqual({ key: SCENES.decks, data: trip });
    expect((checked!.data as DeckCheckSceneData).returnTo).toEqual({
      scene: SCENES.decks,
      data: { ...trip, focusDeckId: "d1" },
    });
  });

  test("Your stats and Deck check's Edit deck come back to Decks still knowing the way back", () => {
    const { actions, left } = visitDecks({ returnTo: seats, returnDeckId: "new" });
    actions.handle({ type: "action", action: "player-stats" });
    actions.handle({ type: "action", action: "stats-check" });
    const trip = { returnTo: seats, returnDeckId: "new" };
    expect(left[0]).toEqual({ key: SCENES.playerStats, data: { from: SCENES.decks, backData: trip } });
    expect((left[1]!.data as DeckCheckSceneData).editReturnTo).toEqual({ key: SCENES.decks, data: trip });
  });

  test("Play this deck takes it to the waiting seat, not to Title", () => {
    const { actions, left } = visitDecks({ returnTo: seats, returnDeckId: "new" });
    actions.handle({ type: "action", action: "stats-play" });
    expect(left).toEqual([{ key: SCENES.seats, data: { draft: "draft", focusDeckId: "d1" } }]);
  });

  test("from Title, Your stats, Deck check and Play this deck behave as before", () => {
    const { actions, left } = visitDecks({});
    actions.handle({ type: "action", action: "player-stats" });
    actions.handle({ type: "action", action: "stats-check" });
    actions.handle({ type: "action", action: "stats-play" });
    expect(left[0]).toEqual({ key: SCENES.playerStats, data: { from: SCENES.decks } });
    expect((left[1]!.data as DeckCheckSceneData).editReturnTo).toBeUndefined();
    expect(left[2]!.key).toBe(SCENES.title);
  });

  test("from Title, the builder keeps its own Back to Decks", () => {
    const { actions, left } = visitDecks({});
    actions.handle({ type: "action", action: "new-deck" });
    expect(left).toEqual([{ key: SCENES.deckBuilder, data: {} }]);
  });
});
