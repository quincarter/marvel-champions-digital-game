// @vitest-environment happy-dom
/**
 * The Aftermath screen of one visit: the fold starts on open, each press of the page goes where it should (the picks to the
 * flow, Next and Back to their screens once, a busy fold ignoring a second tap), Inspect launches an overlay the visit owns,
 * the focus rules (primary, B, Start, View, the chips) and the comic's settle (a tap skips it before it advances). The fold
 * itself is tested in `flow.test.ts`; the routed visit rules in `McCampaignRoute.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  flows: [] as { state: Record<string, unknown>; calls: unknown[][]; loaded: number }[],
  stages: [] as { settling: boolean; skips: number; shown: unknown[]; destroyed: number }[],
  workers: [] as { destroyed: number }[],
  searches: [] as { closed: number; queries: string[] }[],
  /** The room the run is bound to, if any: its starter and the host's controls. */
  room: null as null | {
    pending: Record<string, unknown> | null;
    between: Record<string, unknown>;
    calls: unknown[][];
    listeners: (() => void)[];
    verdict: { ok: boolean; refused?: string; reason?: string };
  },
}));

vi.mock("../../../campaign/room-binding.js", () => ({
  roomBoundRunId: () => (h.room ? "run-1" : null),
  betweenHostStarter: () => (h.room ? () => () => undefined : null),
  betweenHostControls: () => {
    const room = h.room;
    if (!room) return null;
    return {
      state: () => room.between,
      hostId: () => "p-1",
      propose: (...args: unknown[]) => (room.calls.push(["propose", ...args]), room.verdict),
      lock: async (...args: unknown[]) => (room.calls.push(["lock", ...args]), room.verdict),
      submitAsHost: async (...args: unknown[]) => (room.calls.push(["submitAsHost", ...args]), room.verdict),
      candidates: () => [{ id: "p-9", name: "Zed" }],
      handTo: (...args: unknown[]) => void room.calls.push(["handTo", ...args]),
      onChange: (listener: () => void) => {
        room.listeners.push(listener);
        return () => undefined;
      },
    };
  },
}));
vi.mock("./room-model.js", () => ({
  aftermathRoomViewOf: (input: {
    pending: { chooser: string } | null;
    pendingKey: string | null;
    answering: number | null;
    refusal: string | null;
  }) => ({
    model: null,
    waiting: {},
    refusal: input.refusal,
    bar: input.answering === null ? {} : { answer: input.answering },
    lockKey: input.pending?.chooser === "group" ? input.pendingKey : null,
  }),
}));

vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../content/pool.js", () => ({ POOL_VERSION: "test" }));
vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignPagePicture: (_id: string, file: string) => ({ key: file }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));
vi.mock("../../../view/deck-search-client.js", () => ({
  DeckSearchClient: class {
    constructor() {
      h.workers.push(this as unknown as { destroyed: number });
      (this as unknown as { destroyed: number }).destroyed = 0;
    }
    destroy(): void {
      (this as unknown as { destroyed: number }).destroyed++;
    }
  },
}));
vi.mock("../roster/picker-search.js", () => ({
  PickerSearch: class {
    closed = 0;
    queries: string[] = [];
    constructor() {
      h.searches.push(this);
    }
    close(): void {
      this.closed++;
    }
    documents(): void {}
    setQuery(value: string): void {
      this.queries.push(value);
    }
  },
}));
vi.mock("../roster/search-key.js", () => ({ searchKeyOf: () => "k" }));
vi.mock("../../../view/campaign-collection-picker-model.js", () => ({
  collectionPickerAspects: () => ["aggression", "justice"],
  collectionPickerRows: () => [],
  collectionPickerSearchDocumentsOf: () => [],
}));
vi.mock("../../../view/comic-reader-model.js", () => ({
  comicReaderViewOf: (steps: unknown[], current: number) => ({ step: { page: { file: `p${current}` } }, steps }),
  nextComicBeat: (current: number) => current + 1,
  prevComicBeat: (current: number) => current - 1,
}));
vi.mock("./flow.js", () => ({
  AftermathFlow: class {
    calls: unknown[][] = [];
    loaded = 0;
    constructor(public state: Record<string, unknown>) {
      h.flows.push(this);
    }
    betweenSession() {
      return { view: () => ({ step: "aftermath", pending: h.room?.pending ?? null, record: null }) };
    }
    load(): Promise<void> {
      this.loaded++;
      return Promise.resolve();
    }
    pick(...args: unknown[]): void {
      this.calls.push(["pick", ...args]);
    }
    confirmSeat(): void {
      this.calls.push(["confirmSeat"]);
    }
    commit(): Promise<void> {
      this.calls.push(["commit"]);
      return Promise.resolve();
    }
    retry(): Promise<void> {
      this.calls.push(["retry"]);
      return Promise.resolve();
    }
  },
}));
vi.mock("./comic-stage.js", () => ({
  ComicStage: class {
    settling = false;
    skips = 0;
    shown: unknown[] = [];
    destroyed = 0;
    constructor() {
      h.stages.push(this);
    }
    isSettling(): boolean {
      return this.settling;
    }
    skipAhead(): void {
      this.skips++;
      this.settling = false;
    }
    show(_stage: unknown, input: unknown): void {
      this.shown.push(input);
    }
    destroy(): void {
      this.destroyed++;
    }
  },
}));
vi.mock("../../../views/aftermath/mc-aftermath-page/mc-aftermath-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ aftermathPageModelOf: (input: unknown) => input }));

const { AFTERMATH_EVENT } = await import("../../../components/aftermath/aftermath.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startAftermathScreen } = await import("./screen.js");

afterEach(() => {
  h.requests.length = 0;
  h.accept = true;
  h.flows.length = 0;
  h.stages.length = 0;
  h.workers.length = 0;
  h.searches.length = 0;
  h.room = null;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-aftermath-page"];
  Object.assign(page, { comicStage: document.createElement("div"), scroller: null, picker: null });
  const redraw = vi.fn();
  const activated: string[] = [];
  const focused: (string | null)[] = [];
  const launched: { key: string; data: unknown }[] = [];
  const stopped: string[] = [];
  let inspectUp = false;
  const stops = new Map(
    ["next", "next-issue", "commit", "picker-aspect:all", "picker-aspect:aggression", "picker-aspect:justice"].map(
      (key) => [key, { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => void activated.push(key) }],
    ),
  );
  const host = new RoutedCampaignHost<"mc-aftermath-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: { image: (source: unknown) => ({ src: source === null ? null : "blob:page" }) } as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async (fn: () => void) => (fn(), true),
    focus: { focus: (key) => void focused.push(key), focused: null },
    stops: () => stops as never,
  });
  const view = startAftermathScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: {
      isActive: (key: string) => key === SCENES.inspect && inspectUp,
      launch: (key: string, data: unknown) => void launched.push({ key, data }),
      stopOwn: (key: string) => void stopped.push(key),
    } as never,
    hints: { glyph: () => null } as never,
  });
  const flow = h.flows.at(-1)!;
  const stage = h.stages.at(-1)!;
  const say = (detail: object): void => void page.dispatchEvent(new CustomEvent(AFTERMATH_EVENT, { detail }));
  const paint = () => {
    view.paint(page, host.leases, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as { frame: { phone: boolean }; glyph: unknown };
  };
  return {
    visit,
    host,
    view,
    page,
    flow,
    stage,
    say,
    paint,
    activated,
    focused,
    launched,
    stopped,
    redraw,
    setInspect: (up: boolean) => void (inspectUp = up),
    state: flow.state as Record<string, any>,
  };
}

const roomOf = (pending: Record<string, unknown> | null) => {
  const room = {
    pending,
    between: {
      step: "aftermath",
      prompts: [{ seatNumber: 2, seat: "h2", key: "k2", picked: null }],
      seats: [
        { seatNumber: 1, holder: "p-1" },
        { seatNumber: 2, holder: null },
      ],
    },
    calls: [] as unknown[][],
    listeners: [] as (() => void)[],
    verdict: { ok: true } as { ok: boolean; refused?: string; reason?: string },
  };
  h.room = room;
  return room;
};

describe("the Aftermath screen in an online campaign's host", () => {
  it("keeps the host's own pick local, ignores a guest's column and confirms one hero at a time", () => {
    roomOf({ chooser: "eachSeat", seatNumber: 1, instructionId: "i", slot: "s" });
    const { say, flow, state } = open();
    state.phase = "group";
    say({ type: "pick", seat: 1, cardId: "c1" });
    say({ type: "pick", seat: 2, cardId: "c2" });
    say({ type: "commit" });
    expect(flow.calls).toEqual([["pick", 1, "c1"], ["confirmSeat"]]);
  });

  it("answers for an away hero: the pick is local, the bar confirms it through the driver, and a second press waits", async () => {
    const room = roomOf({ chooser: "eachSeat", seatNumber: 2, instructionId: "i", slot: "s" });
    const { say, flow, state } = open();
    state.phase = "group";
    say({ type: "pick", seat: 2, cardId: "c1" });
    expect(flow.calls).toEqual([]);
    say({ type: "room-answer", seat: 2 });
    say({ type: "pick", seat: 2, cardId: "c2" });
    expect(flow.calls).toEqual([["pick", 2, "c2"]]);
    state.group = { decisions: { 2: { kind: "picked", cardId: "c2" } } };
    say({ type: "commit" });
    say({ type: "commit" });
    await flush();
    expect(room.calls).toEqual([["submitAsHost", { kind: "campaign-answer", seat: "h2", key: "k2", picked: ["c2"] }]]);
    // Answered: back to ignoring that column.
    say({ type: "pick", seat: 2, cardId: "c3" });
    expect(flow.calls).toHaveLength(1);
  });

  it("words a refusal from its reason code, never the driver's own text", async () => {
    const room = roomOf({ chooser: "group", seatNumber: null, instructionId: "i", slot: "s" });
    room.verdict = { ok: false, refused: "stale", reason: "Internal detail" };
    const { say, state, paint } = open();
    state.phase = "group";
    say({ type: "pick", seat: 1, cardId: "c1" });
    const model = paint() as unknown as { room: { refusal: string } };
    expect(model.room.refusal).toBe("That was out of date, and the page now shows the latest.");
  });

  it("proposes the host's pick for a group question and locks it from the bar", async () => {
    const room = roomOf({ chooser: "group", seatNumber: null, instructionId: "i", slot: "s" });
    const { say, flow, state } = open();
    state.phase = "group";
    say({ type: "pick", seat: 1, cardId: "c1" });
    say({ type: "decline", seat: 1 });
    await flush();
    expect(flow.calls).toEqual([
      ["pick", 1, "c1"],
      ["pick", 1, null],
    ]);
    expect(room.calls.map((call) => call[0])).toEqual(["propose", "propose"]);
    expect(room.calls[0]![2]).toEqual(["c1"]);
    expect(room.calls[1]![2]).toEqual([]);
    say({ type: "commit" });
    await flush();
    expect(room.calls.at(-1)![0]).toBe("lock");
    expect(flow.calls.at(-1)).toEqual(["pick", 1, null]);
  });

  it("hands a hero on through the room's own hand-over and redraws when the room changes", async () => {
    const room = roomOf({ chooser: "eachSeat", seatNumber: 2, instructionId: "i", slot: "s" });
    const { say, redraw } = open();
    say({ type: "room-hand", seat: 2 });
    say({ type: "room-give", seat: 2, participant: "p-9" });
    expect(room.calls).toEqual([["handTo", 2, "p-9"]]);
    const before = redraw.mock.calls.length;
    room.listeners[0]!();
    await flush();
    expect(redraw.mock.calls.length).toBeGreaterThan(before);
  });

  it("an offline visit has no room controls: picks and the batch commit go straight to the flow", () => {
    const { say, flow } = open();
    say({ type: "room-answer", seat: 1 });
    say({ type: "pick", seat: 2, cardId: "c1" });
    say({ type: "commit" });
    expect(flow.calls).toEqual([["pick", 2, "c1"], ["commit"]]);
  });
});

describe("the Aftermath screen", () => {
  it("folds the finished game as the visit opens and paints the page at its own size", () => {
    const { flow, paint } = open();
    expect(flow.loaded).toBe(1);
    expect(paint().frame.phone).toBe(false);
  });

  it("sends a pick, a decline and the commit to the flow, the seat's own confirm for a one-at-a-time question", () => {
    const { say, flow, state } = open();
    say({ type: "pick", seat: 2, cardId: "c1" });
    say({ type: "decline", seat: 1 });
    say({ type: "commit" });
    state.group = { dealtPerSeat: true };
    say({ type: "commit" });
    expect(flow.calls).toEqual([["pick", 2, "c1"], ["pick", 1, null], ["commit"], ["confirmSeat"]]);
  });

  it("ignores everything but Inspect while a fold is in flight", () => {
    const { say, flow, state, launched } = open();
    state.busy = true;
    say({ type: "pick", seat: 1, cardId: "c1" });
    say({ type: "commit" });
    say({ type: "inspect", cardId: "c1" });
    expect(flow.calls).toEqual([]);
    expect(launched).toEqual([{ key: SCENES.inspect, data: { card: { cardId: "c1", face: { kind: "front" } } } }]);
  });

  it("Back leaves for the Run once; a second press while leaving does nothing; a refused one gives the page back", async () => {
    const one = open();
    one.say({ type: "back" });
    one.say({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignRun, data: { runId: "run-1" } }]);
    expect(one.host.signal.aborted).toBe(true);
    h.requests.length = 0;
    h.accept = false;
    const two = open();
    two.say({ type: "back" });
    await flush();
    expect(two.host.leaving).toBe(false);
    two.say({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("On to the next issue leaves for the opener, or the finale once the campaign is won; never while folding", async () => {
    const one = open();
    one.state.record = { id: "run-1", status: "active" };
    one.state.busy = true;
    one.say({ type: "next" });
    await flush();
    expect(h.requests).toEqual([]);
    one.state.busy = false;
    one.say({ type: "next" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignOpener, data: { runId: "run-1" } }]);
    const two = open();
    two.state.record = { id: "run-1", status: "won" };
    two.say({ type: "next" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignFinale, data: { runId: "run-1" } });
  });

  it("the comic steps by beat, and a tap while the camera settles skips it instead of advancing", () => {
    const { say, state, stage, redraw } = open();
    state.phase = "summary";
    state.record = { id: "run-1", status: "active", seats: [] };
    state.comicSteps = [{}, {}, {}];
    state.comicCurrent = 1;
    stage.settling = true;
    say({ type: "comic", step: "next" });
    stage.settling = true;
    say({ type: "next" });
    expect(stage.skips).toBe(2);
    expect(state.comicCurrent).toBe(1);
    say({ type: "comic", step: "next" });
    expect(state.comicCurrent).toBe(2);
    say({ type: "comic", step: "back" });
    expect(state.comicCurrent).toBe(1);
    expect(redraw).toHaveBeenCalled();
  });

  it("paints the comic into the page's stage with the page's own picture, in the player's motion setting", async () => {
    const { paint, state, stage, page } = open();
    state.phase = "summary";
    state.record = { id: "run-1", status: "active", campaignId: "gmw", seats: [] };
    state.comicSteps = [{}, {}];
    paint();
    await flush();
    expect(stage.shown).toEqual([
      { step: { page: { file: "p0" } }, picture: { src: "blob:page" }, reducedMotion: false },
    ]);
    expect((stage.shown[0] as { picture: unknown }).picture).toBeTruthy();
    expect(page.comicStage).toBeTruthy();
  });

  it("the focus rules: the primary button of each phase, and who may take the pad", () => {
    const { view, state, setInspect } = open();
    const focus = view.focus();
    state.phase = "group";
    expect(focus.primary?.()).toBe("commit");
    state.phase = "loading";
    expect(focus.primary?.()).toBeNull();
    state.phase = "summary";
    expect(focus.primary?.()).toBe("next-issue");
    state.comicSteps = [{}];
    state.record = { id: "run-1", status: "active", seats: [] };
    expect(focus.primary?.()).toBe("next");
    expect(focus.blocked?.()).toBe(false);
    state.busy = true;
    expect(focus.blocked?.()).toBe(true);
    state.busy = false;
    setInspect(true);
    expect(focus.blocked?.()).toBe(true);
  });

  it("B, View and Start leave the comic for the next stop; elsewhere B drops focus and Start presses the primary", async () => {
    const one = open();
    one.state.phase = "summary";
    one.state.record = { id: "run-1", status: "active", seats: [] };
    one.state.comicSteps = [{}];
    one.view.focus().onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignOpener);
    const two = open();
    two.state.phase = "group";
    two.view.focus().onCancel?.();
    expect(two.focused).toEqual([null]);
    two.view.focus().onView?.();
    two.view.focus().onPause?.();
    expect(two.activated).toEqual(["commit"]);
  });

  it("the comic's last beat turns to what was logged before the next issue, never when there is nothing or the campaign is won", async () => {
    const read = (over: object) => {
      const opened = open();
      Object.assign(opened.state, {
        phase: "summary",
        record: { id: "run-1", status: "active", seats: [] },
        comicSteps: [{}],
        recap: [{ key: "a" }],
        ...over,
      });
      opened.say({ type: "next" });
      return opened;
    };
    const one = read({});
    await flush();
    expect(h.requests).toEqual([]);
    expect(one.view.focus().primary?.()).toBe("next-issue");
    one.say({ type: "next" });
    await flush();
    expect(h.requests.map((request) => request.key)).toEqual([SCENES.campaignOpener]);
    read({ recap: [] });
    read({ record: { id: "run-1", status: "won", seats: [] } });
    await flush();
    expect(h.requests.map((request) => request.key)).toEqual([
      SCENES.campaignOpener,
      SCENES.campaignOpener,
      SCENES.campaignFinale,
    ]);
  });

  it("LB and RB step the picker's aspect chips", () => {
    const { view, state, activated } = open();
    state.group = { collectionPick: true, catalog: [] };
    view.focus().onTab?.(1);
    expect(activated).toEqual(["picker-aspect:aggression"]);
    state.pickerAspect = "aggression";
    view.focus().onTab?.(1);
    view.focus().onTab?.(-1);
    expect(activated.slice(1)).toEqual(["picker-aspect:justice", "picker-aspect:all"]);
  });

  it("keeps the card hover away and the pad out while the caret is in the picker's search", () => {
    const { page, view } = open();
    expect(view.hoverBlocked?.()).toBe(false);
    page.dispatchEvent(new CustomEvent("mc-search-focus", { detail: { focused: true } }));
    expect(view.hoverBlocked?.()).toBe(true);
    expect(view.focus().blocked?.()).toBe(true);
    page.dispatchEvent(new CustomEvent("mc-search-focus", { detail: { focused: false } }));
    expect(view.hoverBlocked?.()).toBe(false);
  });

  it("Inspect's overlay, the search worker and the comic stage belong to the visit and go with it", () => {
    const { visit, say, stopped, stage } = open();
    say({ type: "search", value: "iron" });
    expect(h.searches[0]!.queries).toEqual(["iron"]);
    visit.end();
    expect(stopped).toEqual([SCENES.inspect]);
    expect(h.searches[0]!.closed).toBe(1);
    expect(h.workers[0]!.destroyed).toBe(1);
    expect(stage.destroyed).toBeGreaterThan(0);
  });
});
