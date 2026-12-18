/**
 * Take your seats' Random under the Tinkerer setting (#1558), through `SeatsActions`: a roll the player has a deck for seats
 * it with no sheet; a roll with none opens the sheet; a deck the player has for the roll that the roster's filters hide or
 * can't seat is named rather than denied; Reroll moves away from the roll it replaces and says when nothing else is
 * allowed; Create and Import leave with the way back; a deck coming back seats, or says why it can't.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DeckOption } from "../../../view/deck-list-model.js";
import type { SeatOption } from "../../../view/seats.js";
import type { ActiveSeatRosterEntry } from "../../../view/seat-slots.js";
import { initialSetupDraft } from "../../../view/setup-draft.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { t } from "../../../i18n/translate.js";
import { SCENES } from "../../keys.js";

const h = vi.hoisted(() => ({ randomHeroFrom: "tinkerer" }));
// The overlays the actions can open are Phaser scenes; none opens here.
vi.mock("../../name-conflict.js", () => ({ openNameConflictSheet: () => undefined }));
vi.mock("../../unlock-confirm.js", () => ({ unlockOrAsk: () => undefined }));
vi.mock("../seats-flow.js", () => ({
  goToDeckCheckOrTableSetup: () => undefined,
  seatedDecksOf: () => [],
  unresolvedConflictsOf: () => [],
}));
vi.mock("../../../session.js", () => ({
  appSession: () => ({ settings: { randomHeroFrom: h.randomHeroFrom } }),
  deckStorage: () => ({}),
}));
vi.mock("../seats-book.js", async (original) => ({
  ...(await original<object>()),
  tinkererAspectsInPool: () => ["aggression", "justice", "leadership", "protection"],
  deckLockOf: () => null,
}));

const { SeatsActions } = await import("../seats-actions.js");
const { SeatsState } = await import("../seats-state.js");

const deck = (id: string, identityCardId: string, aspects: string[], over: Partial<DeckOption> = {}): DeckOption =>
  ({
    deck: { id, name: id, identityCardId, aspects, cards: [], source: { kind: "userBuilt", createdAt: "" } },
    identityName: identityCardId,
    seatable: true,
    blockedReason: null,
    ...over,
  }) as unknown as DeckOption;

interface Table {
  readonly options: DeckOption[];
  /** Why a deck can't take the active seat, by id; absent is free. */
  readonly blocked?: Readonly<Record<string, string>>;
  readonly filter?: {
    readonly text: string;
    readonly aspect?: "justice" | "protection";
    readonly source?: "precon" | "userBuilt";
  };
}

function visit(table: Table) {
  const st = new SeatsState();
  st.draft = {
    ...initialSetupDraft({ scenarioId: "rhino", seatDeckId: "seated", seed: 1 }),
    activeSeatIndex: 1,
    ...(table.filter ? { heroFilter: table.filter } : {}),
  };
  st.search = { rankedFor: null } as never;
  const book = st.book;
  const seatOf = (o: DeckOption): SeatOption => {
    const id = o.deck.id as string;
    const blockedBy = table.blocked?.[id] ?? (o.seatable ? null : "not legal");
    return { deckId: id, seated: id === "seated", blockedBy, warning: null };
  };
  book.draft = st.draft;
  book.deckOptions = () => table.options;
  book.seating = (options) => new Map(options.map((o) => [o.deck.id as string, seatOf(o)]));
  book.activeRoster = (options) =>
    new Map(
      options.map((o) => [
        o.deck.id as string,
        { ...seatOf(o), seatIndex: null, isActiveSeat: false } as ActiveSeatRosterEntry,
      ]),
    );
  book.aspectCountOf = () => 1;
  book.judgeNow = () => undefined;
  const left: { key: string; data: unknown }[] = [];
  const launched: string[] = [];
  const screen = {
    alive: () => true,
    leave: (key: string, data: unknown) => void left.push({ key, data }),
    launch: (key: string) => void launched.push(key),
  } as unknown as ScreenHost;
  let leaving = 0;
  const actions = new SeatsActions(screen, st, {
    rebuild: () => void (book.draft = st.draft),
    back: () => undefined,
    goToTableSetup: () => undefined,
    leave: () => void leaving++,
    toggleFilters: () => undefined,
    focusSearchField: () => undefined,
    focusedKey: () => null,
    size: () => ({ width: 1280, height: 800 }),
    returnTrip: () => ({ draft: st.draft }),
  });
  return { st, actions, left, launched, leaving: () => leaving };
}

/** Random's press, with `Math.random` answering `values` in turn (then the last again). */
function pressRandom(actions: InstanceType<typeof SeatsActions>, ...values: number[]): void {
  const spy = vi.spyOn(Math, "random").mockImplementation(() => (values.length > 1 ? values.shift()! : values[0]!));
  try {
    actions.onAction("random");
  } finally {
    spy.mockRestore();
  }
}

const seated = deck("seated", "CAP", ["leadership"]);

describe("Random under Tinkerer (#1558)", () => {
  beforeEach(() => void (h.randomHeroFrom = "tinkerer"));

  test("a roll the player has a deck for seats it at once, with no sheet", () => {
    const { st, actions } = visit({
      options: [seated, deck("storm-pro", "STORM", ["protection"]), deck("storm-just", "STORM", ["justice"])],
    });
    // STORM is the only hero to roll (CAP sits at the other seat), then Protection (index 3 of 4).
    pressRandom(actions, 0.6, 0.8);
    expect(st.tinkerer).toBeNull();
    expect(st.draft.seats[1]).toBe("storm-pro");
  });

  test("a roll with no deck opens the sheet, Create deck and Import deck first", () => {
    const { st, actions } = visit({ options: [seated, deck("storm-just", "STORM", ["justice"])] });
    pressRandom(actions, 0.6, 0);
    expect(st.tinkerer).toEqual({ kind: "none", identityCardId: "STORM", aspects: ["aggression"], onlyRoll: false });
    expect(st.draft.seats).toEqual(["seated"]);
  });

  test("a deck for the roll that the source chip hides is named, and Use this deck seats it", () => {
    const precon = deck("storm-precon", "STORM", ["justice"], {});
    const built = deck("storm-agg", "STORM", ["aggression"]);
    const preconOnly = { ...precon, deck: { ...precon.deck, source: { kind: "precon" } } } as unknown as DeckOption;
    const { st, actions } = visit({ options: [seated, preconOnly, built], filter: { text: "", source: "precon" } });
    pressRandom(actions, 0.6, 0);
    expect(st.tinkerer).toMatchObject({ kind: "owned", deckId: "storm-agg", reason: null, usable: true });
    actions.onTinkerer("use");
    expect(st.tinkerer).toBeNull();
    expect(st.draft.seats[1]).toBe("storm-agg");
  });

  test("a precon for the roll that the Yours chip hides is not 'a deck you have': Create and Import stay", () => {
    const precon = deck("storm-precon", "STORM", ["aggression"]);
    const hiddenPrecon = { ...precon, deck: { ...precon.deck, source: { kind: "precon" } } } as unknown as DeckOption;
    const { st, actions } = visit({
      options: [seated, deck("storm-just", "STORM", ["justice"]), hiddenPrecon],
      filter: { text: "", source: "userBuilt" },
    });
    pressRandom(actions, 0.6, 0);
    expect(st.tinkerer).toEqual({ kind: "none", identityCardId: "STORM", aspects: ["aggression"], onlyRoll: false });
  });

  test("an illegal deck for the roll is named with its reason, and Edit deck opens it with the way back", () => {
    const { st, actions, left, leaving } = visit({
      options: [
        seated,
        deck("storm-just", "STORM", ["justice"]),
        deck("storm-agg", "STORM", ["aggression"], { seatable: false }),
      ],
    });
    pressRandom(actions, 0.6, 0);
    expect(st.tinkerer).toMatchObject({ kind: "owned", deckId: "storm-agg", usable: false, reason: "not legal" });
    actions.onTinkerer("edit");
    expect(leaving()).toBe(1);
    expect(left).toHaveLength(1);
    expect(left[0]!.key).toBe(SCENES.deckBuilder);
    expect(left[0]!.data).toMatchObject({ deck: { id: "storm-agg" }, returnTo: { key: SCENES.seats } });
  });

  test("Reroll never brings back the roll it replaces while another is allowed", () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const { st, actions } = visit({ options: [seated, deck("storm-just", "STORM", ["justice"])] });
      st.tinkerer = { kind: "none", identityCardId: "STORM", aspects: ["aggression"] };
      actions.onTinkerer("reroll", () => r);
      // Justice seats the deck; any other aspect opens the sheet on a different roll.
      const now = st.tinkerer as { aspects: readonly string[] } | null;
      if (now) expect(now.aspects).not.toEqual(["aggression"]);
      else expect(st.draft.seats[1]).toBe("storm-just");
    }
  });

  test("Reroll with nothing else allowed shows the same roll and says so", () => {
    const { st, actions } = visit({
      options: [seated, deck("storm-just", "STORM", ["justice"])],
      filter: { text: "", aspect: "protection" },
    });
    st.tinkerer = { kind: "none", identityCardId: "STORM", aspects: ["protection"] };
    actions.onTinkerer("reroll", () => 0);
    expect(st.tinkerer).toEqual({ kind: "none", identityCardId: "STORM", aspects: ["protection"], onlyRoll: true });
  });

  test("Create deck and Import deck leave with the rolled hero and the way back to this seat", () => {
    const a = visit({ options: [seated] });
    a.st.tinkerer = { kind: "none", identityCardId: "STORM", aspects: ["protection"] };
    a.actions.onTinkerer("create");
    expect(a.left).toEqual([
      {
        key: SCENES.deckBuilder,
        data: {
          start: { identityCardId: "STORM", aspects: ["protection"] },
          returnTo: { key: SCENES.seats, data: { draft: a.st.draft } },
        },
      },
    ]);
    const b = visit({ options: [seated] });
    b.st.tinkerer = { kind: "none", identityCardId: "STORM", aspects: ["protection"] };
    b.actions.onTinkerer("import");
    expect(b.left).toEqual([
      {
        key: SCENES.decks,
        data: { openImport: "marvelcdb", returnTo: { key: SCENES.seats, data: { draft: b.st.draft } } },
      },
    ]);
  });

  test("Back shuts the sheet and changes nothing else", () => {
    const { st, actions, left } = visit({ options: [seated] });
    st.tinkerer = { kind: "none", identityCardId: "STORM", aspects: ["protection"] };
    actions.onTinkerer("close");
    expect(st.tinkerer).toBeNull();
    expect(left).toEqual([]);
    expect(st.draft.seats).toEqual(["seated"]);
  });
});

describe("a deck coming back to the seat (#1558)", () => {
  test("seats when it can", () => {
    const { st, actions } = visit({ options: [seated, deck("new", "STORM", ["protection"])] });
    actions.seatArrived("new");
    expect(st.draft.seats[1]).toBe("new");
    expect(st.tinkerer).toBeNull();
  });

  test("an illegal one raises the sheet with why, offering Edit deck", () => {
    const { st, actions } = visit({ options: [seated, deck("new", "STORM", ["protection"], { seatable: false })] });
    actions.seatArrived("new");
    expect(st.draft.seats).toEqual(["seated"]);
    expect(st.tinkerer).toEqual({
      kind: "arrived",
      identityCardId: "STORM",
      aspects: ["protection"],
      deckId: "new",
      deckName: "new",
      reason: "not legal",
      usable: false,
    });
  });

  test("a legal one the table keeps out says why, with no Edit deck", () => {
    const blockedBy = t("seats.alreadyAtTable", { name: "Captain America" });
    const { st, actions } = visit({
      options: [seated, deck("new", "CAP", ["justice"])],
      blocked: { new: blockedBy },
    });
    actions.seatArrived("new");
    expect(st.tinkerer).toMatchObject({ kind: "arrived", reason: blockedBy, usable: true });
  });
});
