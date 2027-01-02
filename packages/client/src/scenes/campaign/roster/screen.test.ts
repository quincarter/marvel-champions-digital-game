// @vitest-environment happy-dom
/**
 * The Roster screen of one visit: the saved decks' load and its failure, the picker (open, pick, close, B closes it before
 * leaving), Back once and a refused hand-over, the name conflict sheet before signing, the signing transaction (success,
 * failure, a visit that ended meanwhile), the focus rules and the typing rule, and a load that finishes after the page went.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  lists: [] as { resolve: (decks: unknown) => void; reject: (error: unknown) => void }[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  canSign: true,
  conflicts: [] as unknown[],
  sheets: [] as { onContinue: () => void }[],
  starts: [] as { resolve: (record: { id: string }) => void; reject: (error: unknown) => void; input: unknown }[],
  archived: [] as string[],
  gates: [] as boolean[],
  launches: [] as { key: string; data: unknown }[],
  covered: false,
  picker: null as unknown,
  installed: [] as { id: string; name: string }[],
  defaults: [] as string[],
}));

vi.mock("../../../session.js", () => ({
  appSession: () => ({ settings: { houseRulesDefault: h.defaults } }),
  deckStorage: () => ({
    list: () => new Promise((resolve, reject) => h.lists.push({ resolve, reject })),
  }),
  campaignService: () => ({
    start: (input: unknown) =>
      new Promise((resolve, reject) => h.starts.push({ resolve: resolve as never, reject, input })),
  }),
}));
vi.mock("../../../campaign/story.js", () => ({ storyFor: () => ({ castIdentityIds: ["a"] }) }));
vi.mock("../../../content/pool.js", () => ({
  POOL_VERSION: "v1",
  currentCardsById: () => new Map(),
  currentPool: () => ({}),
  currentPoolKey: () => "key",
}));
vi.mock("../../../settings.js", () => ({ tableRulesOf: () => null }));
vi.mock("../../../packs/game-packs.js", () => ({ installedSetupHouseRules: () => h.installed }));
vi.mock("../../../view/campaign-roster-model.js", () => ({
  ROSTER_SEAT_COUNT: 4,
  pickerSearchDocumentsOf: () => [],
  preconRosterOf: () => [{ id: "deck-a", identityCardId: "a" }, null, null, null],
  rosterModelOf: () => ({ canSign: h.canSign }),
}));
vi.mock("../../../view/name-conflicts.js", () => ({
  applyDeckSwaps: (deck: unknown) => deck,
  replacedIn: () => [{ from: "x", to: "y", copies: 1 }],
  nameConflictsOf: () => h.conflicts,
  unresolvedConflicts: (found: unknown[]) => found,
}));
vi.mock("../../../view/deck-search-client.js", () => ({
  DeckSearchClient: class {
    destroy(): void {}
    setDocuments(): void {}
    search(): void {}
    cancel(): void {}
  },
}));
vi.mock("../../../view/seed.js", () => ({ rollSeed: () => 7 }));
vi.mock("../../../dom/busy-gate.js", () => ({ gatePanels: (_pages: unknown, held: boolean) => h.gates.push(held) }));
vi.mock("../../../packs/pack-registry.js", () => ({ onLoadedPacksChange: () => () => undefined }));
vi.mock("../../../i18n/translate.js", () => ({ t: (key: string) => key }));
vi.mock("../../../views/roster/mc-roster-page/mc-roster-page.js", () => ({}));
vi.mock("../shared/archive-run.js", () => ({
  archiveRunOf: async (_service: unknown, id: string) => void h.archived.push(id),
}));
vi.mock("../../name-conflict.js", () => ({
  openNameConflictSheet: (_screen: unknown, data: { onContinue: () => void }) => void h.sheets.push(data),
}));
vi.mock("./debug.js", () => ({ publishRosterDebug: () => undefined, clearRosterDebug: () => undefined }));
vi.mock("./page-model.js", () => ({
  rosterPageModelOf: (input: unknown) => ({ model: input, picker: h.picker }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { ROSTER_EVENT } = await import("../../../components/roster/roster.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startRosterScreen } = await import("./screen.js");

afterEach(() => {
  h.lists.length = 0;
  h.requests.length = 0;
  h.accept = true;
  h.canSign = true;
  h.conflicts = [];
  h.sheets.length = 0;
  h.starts.length = 0;
  h.archived.length = 0;
  h.gates.length = 0;
  h.launches.length = 0;
  h.covered = false;
  h.picker = null;
  h.installed = [];
  h.defaults = [];
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

interface Painted {
  state: {
    pickerSeat: number | null;
    signing: boolean;
    error: string | null;
    seats: unknown[];
    saved: { status?: string };
    houseRules: string[];
  };
}

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-roster-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-roster-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () => new Map(),
  });
  const view = startRosterScreen({
    scene: {} as never,
    data: { campaignId: "trors" },
    host,
    screen: {
      isActive: () => h.covered,
      launch: (key: string, data: unknown) => void h.launches.push({ key, data }),
      stopOwn: () => undefined,
    } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ROSTER_EVENT, { detail }));
  return { visit, host, view, page, painted, press, redraw };
}

describe("the Roster screen", () => {
  it("reads the saved decks for the visit, and says so when the read fails", async () => {
    const { painted, redraw } = open();
    expect(h.lists).toHaveLength(1);
    h.lists[0]!.resolve([]);
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(painted().state.seats[0]).toMatchObject({ id: "deck-a" });
    const two = open();
    h.lists[1]!.reject(new Error("storage"));
    await flush();
    two.press({ type: "retry-decks" });
    expect(h.lists).toHaveLength(3);
  });

  it("opens the picker on a seat, seats a deck, and B closes the picker before it leaves", async () => {
    const { painted, press, view } = open();
    press({ type: "seat", number: 2 });
    expect(painted().state.pickerSeat).toBe(2);
    h.picker = { options: [{ deck: { id: "deck-b" }, blocked: false }] };
    painted();
    press({ type: "pick", deckId: "deck-b" });
    expect(painted().state.seats[1]).toMatchObject({ id: "deck-b" });
    expect(painted().state.pickerSeat).toBeNull();
    press({ type: "seat", number: 3 });
    view.focus().onCancel?.();
    expect(painted().state.pickerSeat).toBeNull();
    expect(h.requests).toEqual([]);
    expect(view.focus().primary?.()).toBe("cta");
    press({ type: "seat", number: 3 });
    expect(view.focus().primary?.()).toBeNull();
  });

  it("a blocked deck seats nobody", () => {
    const { painted, press } = open();
    press({ type: "seat", number: 2 });
    h.picker = { options: [{ deck: { id: "deck-b" }, blocked: true }] };
    painted();
    press({ type: "pick", deckId: "deck-b" });
    expect(painted().state.seats[1]).toBeNull();
    expect(painted().state.pickerSeat).toBe(2);
  });

  it("Remove empties the seat and closes the picker", () => {
    const { painted, press } = open();
    press({ type: "seat", number: 1 });
    press({ type: "remove-seat" });
    expect(painted().state.seats[0]).toBeNull();
    expect(painted().state.pickerSeat).toBeNull();
  });

  it("Back leaves for the Cover once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignCover, data: { campaignId: "trors" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("Back from an open picker leaves, and a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "seat", number: 2 });
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("Inspect launches the hero's identity card in full", () => {
    const { press } = open();
    press({ type: "inspect", cardId: "a" });
    expect(h.launches).toEqual([{ key: SCENES.inspect, data: { card: { cardId: "a", face: { kind: "front" } } } }]);
  });

  it("signs the run with the seats and hands over to the opener", async () => {
    const { press, painted } = open();
    press({ type: "cta" });
    expect(painted().state.signing).toBe(true);
    expect(h.gates).toEqual([true]);
    await flush();
    expect(h.starts).toHaveLength(1);
    expect(h.starts[0]!.input).toMatchObject({
      ...{ campaignId: "trors", poolVersion: "v1", seed: 7 },
      seats: [{ identityCardId: "a", replaced: [{ from: "x", to: "y", copies: 1 }] }],
    });
    // A second Sign while signing does nothing.
    press({ type: "cta" });
    h.starts[0]!.resolve({ id: "run-1" });
    await flush();
    expect(h.starts).toHaveLength(1);
    expect(h.requests).toEqual([{ key: SCENES.campaignOpener, data: { runId: "run-1" } }]);
  });

  it("a failed write gives the page back with the reason", async () => {
    const { press, painted } = open();
    press({ type: "cta" });
    await flush();
    h.starts[0]!.reject(new Error("disk full"));
    await flush();
    expect(painted().state.signing).toBe(false);
    expect(painted().state.error).toBe("disk full");
    expect(h.gates).toEqual([true, false]);
    expect(h.requests).toEqual([]);
  });

  it("a refused hand-over archives the run just made and gives the page back", async () => {
    h.accept = false;
    const { press, painted } = open();
    press({ type: "cta" });
    await flush();
    h.starts[0]!.resolve({ id: "run-2" });
    await flush();
    expect(h.archived).toEqual(["run-2"]);
    expect(painted().state.signing).toBe(false);
    expect(painted().state.error).toBe("roster.error.fallback");
  });

  it("a visit that ended while signing navigates nothing and archives the run", async () => {
    const { press, visit } = open();
    press({ type: "cta" });
    await flush();
    visit.end();
    h.starts[0]!.resolve({ id: "run-3" });
    await flush();
    expect(h.requests).toEqual([]);
    expect(h.archived).toEqual(["run-3"]);
  });

  it("signs the chosen house rules only when there are some, and drops one no longer installed", async () => {
    // The signing gate is shared by the scene, so each signing is finished before the next starts.
    const sign = async (page: ReturnType<typeof open>, index: number): Promise<unknown> => {
      page.press({ type: "cta" });
      await flush();
      const start = h.starts[index]!;
      start.resolve({ id: `run-${index}` });
      await flush();
      return start.input;
    };
    expect(await sign(open(), 0)).not.toHaveProperty("houseRules");

    h.installed = [
      { id: "rule-a", name: "A" },
      { id: "rule-b", name: "B" },
    ];
    h.defaults = ["rule-a", "rule-b"];
    expect(await sign(open(), 1)).toMatchObject({ houseRules: ["rule-a", "rule-b"] });

    const three = open();
    h.installed = [{ id: "rule-b", name: "B" }];
    expect(await sign(three, 2)).toMatchObject({ houseRules: ["rule-b"] });

    const four = open();
    h.installed = [];
    expect(await sign(four, 3)).not.toHaveProperty("houseRules");
  });

  it("an unanswered name clash opens the sheet first, and its Continue signs", async () => {
    h.conflicts = [{ card: "x" }];
    const { press, painted } = open();
    press({ type: "cta" });
    expect(h.sheets).toHaveLength(1);
    expect(painted().state.signing).toBe(false);
    h.sheets[0]!.onContinue();
    expect(painted().state.signing).toBe(true);
  });

  it("nothing signs behind the open picker or when the roster cannot sign", () => {
    const one = open();
    one.press({ type: "seat", number: 2 });
    one.press({ type: "cta" });
    expect(h.starts).toHaveLength(0);
    h.canSign = false;
    const two = open();
    two.press({ type: "cta" });
    expect(two.painted().state.signing).toBe(false);
  });

  it("the route stands aside for a sheet, Inspect or a signing; typing blocks the card hover only", async () => {
    const { view, press, page } = open();
    expect(view.focus().blocked?.()).toBe(false);
    h.covered = true;
    expect(view.focus().blocked?.()).toBe(true);
    h.covered = false;
    expect(view.hoverBlocked?.()).toBe(false);
    press({ type: "seat", number: 1 });
    page.dispatchEvent(new CustomEvent("mc-search-focus", { detail: { focused: true } }));
    expect(view.hoverBlocked?.()).toBe(true);
    expect(view.focus().blocked?.()).toBe(false);
    press({ type: "close-picker" });
    expect(view.hoverBlocked?.()).toBe(false);
    press({ type: "cta" });
    expect(view.focus().blocked?.()).toBe(true);
    await flush();
  });

  it("the focus walks Back, the seats and Sign; with the picker open, only the picker", () => {
    const { view, press } = open();
    const keys = ["pick-row-1", "cta", "seat-2", "back", "pick-search", "seat-1", "pick-close"];
    expect(view.arrange?.(keys)).toEqual(["back", "seat-1", "seat-2", "cta"]);
    press({ type: "seat", number: 1 });
    expect(view.arrange?.(keys)).toEqual(["pick-close", "pick-search", "pick-row-1"]);
  });

  it("starts with the default house rules that are still installed", () => {
    h.installed = [{ id: "rule-a", name: "A" }];
    h.defaults = ["rule-a", "rule-gone"];
    const { painted } = open();
    expect(painted().state.houseRules).toEqual(["rule-a"]);
  });

  it("a house-rule press toggles the rule on and off and redraws", () => {
    h.installed = [{ id: "rule-a", name: "A" }];
    const { painted, press, redraw } = open();
    expect(painted().state.houseRules).toEqual([]);
    redraw.mockClear();
    press({ type: "house-rule", id: "rule-a" });
    expect(painted().state.houseRules).toEqual(["rule-a"]);
    expect(redraw).toHaveBeenCalledTimes(1);
    press({ type: "house-rule", id: "rule-a" });
    expect(painted().state.houseRules).toEqual([]);
    press({ type: "house-rule", id: "not-installed" });
    expect(painted().state.houseRules).toEqual([]);
  });

  it("the house-rule focus stops sit between the seats and Sign", () => {
    const { view } = open();
    const keys = ["cta", "house-rule:b", "seat-2", "back", "house-rule:a", "seat-1", "other"];
    expect(view.arrange?.(keys)).toEqual(["back", "seat-1", "seat-2", "house-rule:b", "house-rule:a", "cta"]);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, redraw } = open();
    redraw.mockClear();
    visit.end();
    h.lists[0]!.resolve([]);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
  });
});
