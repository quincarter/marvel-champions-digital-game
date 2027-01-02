/**
 * Decks' redraw refreshes the deck options sheet a tick later (#958 review). The sheet scene is shared by every visit to
 * Decks, so that delayed refresh is the visit's own timer and names the sheet it opened: an old visit's timer never runs
 * after the player left, and never redraws the sheet a newer visit opened.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { DeckActionsSheetData } from "../deck-actions-sheet.js";
import { RouteVisit } from "../../router/route-visit.js";
import { visitScreenHost, type ScreenHost } from "../../services/screen-host.js";
import { SCENES } from "../keys.js";
import type { DecksBook } from "./decks-book.js";
import type { DecksState } from "./decks-state.js";

vi.mock("../../session.js", () => ({ deckStorage: () => ({}) }));
vi.mock("./decks-list-model.js", () => ({ deckPicture: () => null, pressDeckChip: () => undefined }));

const { DecksActions } = await import("./decks-actions.js");

/** The one sheet scene every launch reuses: it redraws for the launch it is showing only, as `DeckActionsSheet` does. */
class FakeSheet {
  data: DeckActionsSheetData | null = null;
  readonly draws: DeckActionsSheetData[] = [];
  refreshFor(data: DeckActionsSheetData): void {
    if (this.data === data) this.draws.push(data);
  }
}

function sceneHost(sheet: FakeSheet): ScreenHost {
  return {
    key: SCENES.decks,
    alive: () => true,
    isActive: (key: string) => key === SCENES.deckActions && sheet.data !== null,
    getScene: (key: string) => (key === SCENES.deckActions ? sheet : null),
    runningKeys: () => [],
    launch: (key: string, data?: object) => {
      if (key === SCENES.deckActions) sheet.data = data as DeckActionsSheetData;
    },
    stopOwn: () => undefined,
    leave: () => undefined,
    holdInput: () => undefined,
    onEnd: () => undefined,
    onceGame: () => () => undefined,
  } as unknown as ScreenHost;
}

const option = { deck: { id: "d1", identityCardId: "hero", source: { kind: "saved" } }, seatable: true };
const book = { communityOffers: () => [], deckOptions: () => [option] } as unknown as DecksBook;

/** One visit to Decks on the narrow layout (a tap opens the options sheet), its later refreshes on the visit's own timer. */
function visitDecks(sheet: FakeSheet) {
  const visit = new RouteVisit();
  const st = { selectedDeckId: null, paneCard: null } as unknown as DecksState;
  const actions = new DecksActions(visitScreenHost(sceneHost(sheet), visit), st, book, {
    rebuild: () => undefined,
    recount: () => undefined,
    focusKey: () => undefined,
    tabsShown: () => true,
    isActive: () => visit.alive,
    later: (fn) => void visit.setTimeout(fn, 0),
  });
  return { visit, actions };
}

describe("the deck options sheet refresh", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test("refreshes the sheet this visit opened, a tick later", () => {
    const sheet = new FakeSheet();
    const { actions } = visitDecks(sheet);
    actions.tapDeck("d1");
    const opened = sheet.data;
    actions.refreshSheet();
    expect(sheet.draws).toEqual([]);
    vi.runAllTimers();
    expect(sheet.draws).toEqual([opened]);
  });

  test("an old visit's refresh never runs after it ended, and never redraws the next visit's sheet", () => {
    const sheet = new FakeSheet();
    const a = visitDecks(sheet);
    a.actions.tapDeck("d1");
    a.actions.refreshSheet();
    // The player leaves Decks and comes back before the tick: the same sheet scene, opened by the new visit.
    a.visit.end();
    sheet.data = null;
    const b = visitDecks(sheet);
    b.actions.tapDeck("d1");
    const bSheet = sheet.data;
    vi.runAllTimers();
    expect(sheet.draws).toEqual([]);
    expect(a.visit.held).toBe(0);
    // A refresh the old visit's actions ask for now schedules nothing either.
    a.actions.refreshSheet();
    vi.runAllTimers();
    expect(sheet.draws).toEqual([]);
    // The new visit's own refresh reaches its sheet.
    b.actions.refreshSheet();
    vi.runAllTimers();
    expect(sheet.draws).toEqual([bSheet]);
  });

  test("a live visit's refresh leaves a sheet someone else opened since alone", () => {
    const sheet = new FakeSheet();
    const { actions } = visitDecks(sheet);
    actions.tapDeck("d1");
    actions.refreshSheet();
    // Another screen launches the same sheet scene with its own data before the tick.
    sheet.data = { ...sheet.data! };
    vi.runAllTimers();
    expect(sheet.draws).toEqual([]);
  });
});
