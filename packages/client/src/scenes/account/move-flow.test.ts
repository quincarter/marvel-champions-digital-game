import { afterEach, describe, expect, it, vi } from "vitest";
import type { MovableItem, MoveFailure, MoveState, ParcelItemState } from "../../account-move/account-move.types.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import type { SaveMeta } from "../../engine/game-storage.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { accountController, AccountStore, setAccountController } from "../../shared/stores/account.store.js";
import type { AccountController, AccountStatus, SignInMethodsStatus } from "../../shared/stores/account.store.types.js";
import { AccountFlow } from "./flow.js";
import { moveFailureText } from "./move-model.js";

const glyphs = { glyph: () => undefined } as unknown as ControlGlyphs;
const size = { width: 375, height: 667 };

const game = (id: string, platform: string, status = "won"): MovableItem => ({
  kind: "game",
  id,
  save: {
    id,
    status,
    createdAt: Date.UTC(2026, 0, 5),
    updatedAt: Date.UTC(2026, 0, 6),
    lastPlayedOn: { platform },
  } as unknown as SaveMeta,
});
const ITEMS: readonly MovableItem[] = [
  game("g1", "web"),
  game("g2", "android", "inProgress"),
  game("g3", "web"),
  {
    kind: "campaign",
    id: "c1",
    campaignId: "trors",
    name: "Red Skull run",
    status: "active",
    createdAt: 1,
    updatedAt: 2,
    gameIds: ["g3"],
  },
  { kind: "deck", id: "d1", name: "My deck", identityCardId: "01001a", updatedAt: 3 },
];

const items = (...spec: [ParcelItemState["kind"], ParcelItemState["delivery"]][]): ParcelItemState[] =>
  spec.map(([kind, delivery], i) => ({ kind, id: `i${i}`, broughtBy: null, delivery }));
const parcel = (
  phase: "waiting" | "delivered",
  here: "source" | "target" | "other" | "signed-out",
  list = items(["game", "waiting"], ["game", "waiting"], ["deck", "waiting"]),
): MoveState => ({ phase, madeAt: 1, here, bound: false, items: list });

function setup(first: MoveState = { phase: "none" }, status?: AccountStatus) {
  const state = {
    move: first,
    status: status ?? ({ kind: "signed-in", accountId: "a", devices: [] } as AccountStatus),
    methods: {
      list: { kind: "ready", methods: [{ id: "idn_1", kind: "email", label: "bo@x.test", removable: true }] },
      add: { kind: "none" },
    } as SignInMethodsStatus,
  };
  const service = {
    state: vi.fn(async () => state.move),
    movableItems: vi.fn(async () => ITEMS),
    start: vi.fn(async () => ({ ok: true }) as { ok: true } | { ok: false; reason: MoveFailure }),
    deliver: vi.fn(async () => ({ ok: true }) as { ok: true } | { ok: false; reason: MoveFailure }),
    removeMoved: vi.fn(async () => ({ ok: true }) as const),
    keepBoth: vi.fn(async () => ({ ok: true }) as const),
    cancel: vi.fn(async () => ({ ok: true }) as const),
  };
  const signOut = vi.fn(async () => undefined);
  setAccountController({
    signOut,
    signInMethods: () => state.methods,
    status: () => state.status,
    busy: () => false,
    inApp: () => false,
    forApp: () => false,
    leavePage: () => undefined,
  } as unknown as AccountController);
  const leave = vi.fn();
  const store = new AccountStore();
  const flow = new AccountFlow({
    host: { leave, isActive: () => false } as unknown as ScreenHost,
    store,
    move: {
      service: async () => service as never,
      nameOf: async (meta) => `Rhino ${(meta as { id: string }).id}`,
    },
  });
  const model = () => flow.build(size, glyphs);
  const read = async () => {
    flow.follow();
    await vi.waitFor(() => expect(store.st.data.move.state).not.toBeNull());
  };
  const press = (action: Parameters<typeof flow.heard>[0]) => flow.heard(action);
  const act = async (action: "open" | "start" | "deliver" | "keep" | "cancel") => {
    press({ type: "move", action });
    await vi.waitFor(() => expect(store.st.data.move.busy).toBeNull());
  };
  return { flow, store, state, service, signOut, leave, model, read, press, act };
}

afterEach(() => setAccountController(null));

describe("the entry", () => {
  it("is under Your data with its line, once the state is read", async () => {
    const t = setup();
    expect(t.model().moveEntry).toBeNull();
    await t.read();
    expect(t.model().moveEntry).toMatchObject({
      lines: [expect.stringMatching(/two people/)],
      buttons: [{ action: "open" }],
    });
    expect(t.model().move).toBeNull();
  });
});

describe("choosing what moves", () => {
  const open = async () => {
    const t = setup();
    await t.read();
    await t.act("open");
    return t;
  };
  const rows = (t: Awaited<ReturnType<typeof open>>) => t.model().movePick!.sections.map((s) => s.rows);

  it("takes the page, names the games and says campaigns and decks are only copied", async () => {
    const t = await open();
    const page = t.model();
    expect([page.data, page.devices, page.profile, page.move]).toEqual([null, null, null, null]);
    expect(page.movePick!.note).toMatch(/only copied/);
    expect(page.movePick!.next.disabled).toBe(true);
    expect(rows(t).map((list) => list.length)).toEqual([3, 1, 1]);
    expect(rows(t)[0]![1]!.meta).toMatch(/In progress.*/);
    expect(rows(t)[0]![0]!.name).toBe("Rhino g1");
    expect(t.flow.takeLanding()?.focus[0]).toBe("move:select-all");
  });

  it("filters games only, and selects what is shown", async () => {
    const t = await open();
    t.press({ type: "move-filter", group: "platform", value: "android" });
    expect(rows(t).map((list) => list.length)).toEqual([1, 1, 1]);
    t.press({ type: "move", action: "select-all" });
    expect(t.model().movePick!.count).toBe("Chosen: 2 games, 1 campaign, and 1 deck.".replace(", and", " and"));
  });

  it("locks a picked campaign's games in", async () => {
    const t = await open();
    t.press({ type: "move-toggle", key: "campaign:c1" });
    expect(rows(t)[0]![2]).toMatchObject({ checked: true, locked: true });
    expect(rows(t)[0]![2]!.meta).toMatch(/Comes with Red Skull run/);
    t.press({ type: "move-toggle", key: "campaign:c1" });
    expect(rows(t)[0]![2]).toMatchObject({ checked: false, locked: false });
  });

  it("clears an older-than preset pressed again, and a typed day replaces it", async () => {
    const t = await open();
    t.press({ type: "move-older", days: 30 });
    expect(t.model().movePick!.dates!.to).not.toBe("");
    t.press({ type: "move-older", days: 30 });
    expect(t.model().movePick!.dates!.to).toBe("");
    t.press({ type: "move-day", edge: "from", day: "2030-01-01" });
    expect(rows(t)[0]).toEqual([]);
  });

  it("reviews, goes back a step at a time, and leaves the page where it was", async () => {
    const t = await open();
    t.press({ type: "move", action: "next" });
    expect(t.model().moveReview).toBeNull();
    t.press({ type: "move-toggle", key: "game:g1" });
    t.press({ type: "move", action: "next" });
    const review = t.model().moveReview!;
    expect(review.lines.join(" ")).toMatch(/1 game.*only copied.*You'll be signed out here.*replaced/s);
    expect(review.buttons.map((b) => b.action)).toEqual(["backup", "start", "back"]);
    expect(t.flow.takeLanding()?.focus[0]).toBe("move:back");
    t.flow.cancel();
    expect(t.model().movePick).not.toBeNull();
    t.flow.back();
    expect(t.model().movePick).toBeNull();
    expect(t.leave).not.toHaveBeenCalled();
  });

  it("sets the saves aside, then signs out keeping them", async () => {
    const t = await open();
    t.press({ type: "move-toggle", key: "game:g1" });
    t.press({ type: "move-toggle", key: "deck:d1" });
    t.press({ type: "move", action: "next" });
    await t.act("start");
    expect(t.service.start).toHaveBeenCalledWith({ games: ["g1"], campaigns: [], decks: ["d1"] });
    await vi.waitFor(() => expect(t.signOut).toHaveBeenCalledWith(true));
  });

  it("stays on the review and stays signed in when setting aside fails", async () => {
    const t = await open();
    t.service.start.mockResolvedValue({ ok: false, reason: "not-synced" });
    t.press({ type: "move-toggle", key: "game:g1" });
    t.press({ type: "move", action: "next" });
    await t.act("start");
    expect(t.signOut).not.toHaveBeenCalled();
    expect(t.model().moveReview!.status).toEqual({ tone: "error", text: moveFailureText("not-synced") });
  });
});

describe("a move under way", () => {
  const panel = async (move: MoveState, status?: AccountStatus) => {
    const t = setup(move, status);
    await t.read();
    return { t, model: t.model().move!, actions: () => t.model().move!.buttons.map((b) => b.action) };
  };

  it.each([
    ["signed-out", { kind: "signed-out" } as AccountStatus, /Sign in to the account they are going to/],
    ["source", undefined, /Sign out, then sign in to the other/],
    ["other", undefined, /isn't the account/],
  ] as const)("waits (%s) with Cancel only", async (here, status, words) => {
    const p = await panel(parcel("waiting", here), status);
    expect(p.model.lines[0]).toBe("Waiting to go to another account: 2 games and 1 deck.");
    expect(p.model.lines.join(" ")).toMatch(words);
    expect(p.actions()).toEqual(["cancel"]);
    await p.t.act("cancel");
    expect(p.t.service.cancel).toHaveBeenCalled();
  });

  it("asks the other account by name before adding", async () => {
    const p = await panel(parcel("waiting", "target"));
    expect(p.model.lines.join(" ")).toContain("Add 3 items to bo@x.test?");
    expect(p.actions()).toEqual(["deliver", "cancel"]);
    expect(p.t.model().moveEntry).toBeNull();
    await p.t.act("deliver");
    expect(p.t.service.deliver).toHaveBeenCalled();
    expect(p.t.flow.takeLanding()?.reveal).toBe("move");
  });

  it("says why a delivery failed", async () => {
    const p = await panel(parcel("waiting", "target"));
    p.t.service.deliver.mockResolvedValue({ ok: false, reason: "not-proven" });
    await p.t.act("deliver");
    expect(p.t.model().move!.status?.text).toBe(moveFailureText("not-proven"));
  });

  const delivered = items(["game", "delivered"], ["deck", "delivered"], ["game", "conflict"]);

  it("says what arrived and the conflicts on the other account", async () => {
    const p = await panel(parcel("delivered", "target", delivered));
    expect(p.model.lines[0]).toBe("Arrived: 1 game and 1 deck.");
    expect(p.model.lines[1]).toMatch(/1 item was already there/);
    expect(p.model.lines[2]).toMatch(/first account.*keep both/);
    expect(p.actions()).toEqual(["keep"]);
    await p.t.act("keep");
    expect(p.t.service.keepBoth).toHaveBeenCalled();
  });

  it("removes on the first account only after a confirm naming the count", async () => {
    const p = await panel(parcel("delivered", "source", delivered));
    expect(p.actions()).toEqual(["remove", "keep"]);
    p.t.press({ type: "move", action: "remove" });
    expect(p.t.flow.confirming).toBe(true);
    const confirm = p.t.model().confirm!;
    expect(confirm.heading).toBe("Remove 1 moved game?");
    expect(confirm.body).toMatch(/every device.*stay.*bring it back/);
    p.t.press({ type: "confirm", answer: "cancel" });
    expect(p.t.service.removeMoved).not.toHaveBeenCalled();
    p.t.press({ type: "move", action: "remove" });
    p.t.press({ type: "confirm", answer: "ok" });
    await vi.waitFor(() => expect(p.t.service.removeMoved).toHaveBeenCalled());
  });

  it("offers no removal when only campaigns and decks went", async () => {
    const p = await panel(parcel("delivered", "source", items(["deck", "delivered"])));
    expect(p.actions()).toEqual(["keep"]);
  });

  it("reports what stayed and why", async () => {
    const p = await panel({
      phase: "finished",
      report: {
        removed: ["x", "y"],
        kept: [
          { id: "g1", reason: "changed" },
          { id: "g2", reason: "unfolded-campaign" },
          { id: "gone", reason: "game-open" },
          { id: "g3", reason: "not-delivered" },
        ],
        copied: { campaigns: 1, decks: 2 },
      },
    });
    const text = p.model.lines.join("\n");
    expect(text).toContain("Removed 2 games from this account.");
    expect(text).toContain("Rhino g1 stayed: it changed here");
    expect(text).toContain("Rhino g2 stayed: its result isn't in its campaign's log");
    expect(text).toContain("Saved game stayed: it is being played.");
    expect(text).toContain("Rhino g3 stayed: the other account already had");
    expect(text).toContain("1 campaign and 2 decks");
    expect(p.actions()).toEqual(["cancel"]);
  });

  it("is read again, and the old step dropped, for another account", async () => {
    const t = setup();
    await t.read();
    await t.act("open");
    t.state.status = { kind: "signed-in", accountId: "b", devices: [] };
    t.state.move = parcel("waiting", "target");
    await t.read();
    await vi.waitFor(() => expect(t.model().move).not.toBeNull());
    expect(t.model().movePick).toBeNull();
  });

  it("lands on the panel again when the page changes account under a move", async () => {
    const t = setup(parcel("waiting", "source"));
    await t.read();
    expect(t.flow.takeLanding()).toBeNull();
    t.state.status = { kind: "signed-out" };
    t.state.move = parcel("waiting", "signed-out");
    t.flow.follow();
    await vi.waitFor(() => expect(t.store.st.data.landing?.focus).toContain("move:cancel"));
  });

  it("words every failure differently", () => {
    const all: MoveFailure[] = [
      "not-signed-in",
      "offline",
      "sync-incomplete",
      "sync-failed",
      "space-full",
      "storage",
      "busy",
      "no-locks",
      "parcel-exists",
      "no-parcel",
      "nothing-selected",
      "gone",
      "not-synced",
      "source-account",
      "wrong-account",
      "not-delivered",
      "not-proven",
    ];
    expect(new Set(all.map((reason) => moveFailureText(reason))).size).toBe(all.length);
  });
});

describe("the sign-in question for an empty account", () => {
  const asked = (spaceBytes: number, accountEmpty?: true) => ({
    kind: "existing-saves" as const,
    ...(accountEmpty ? { accountEmpty } : {}),
    preview: {
      device: { games: 1, finishedGames: 1, gamesInProgress: 0, campaigns: 0, decks: 0, keptProgress: 0, other: 0 },
      spaceBytes,
    },
  });

  it("says using the account's saves leaves this device with none", () => {
    const empty = setup({ phase: "none" }, asked(5000, true)).model().existing!;
    expect(empty.account).toMatch(/no saves yet/);
    expect(empty.replace.detail).toMatch(/left with none/);
    // The size is no proof: it can read 0 for an account that does hold saves.
    for (const spaceBytes of [0, 5000]) {
      const full = setup({ phase: "none" }, asked(spaceBytes)).model().existing!;
      expect(full.account).not.toMatch(/no saves yet/);
      expect(full.replace.detail).not.toMatch(/left with none/);
    }
  });
});

describe("replacing this device's saves during a move", () => {
  const status = {
    kind: "existing-saves" as const,
    move: true as const,
    preview: {
      device: { games: 3, finishedGames: 2, gamesInProgress: 1, campaigns: 1, decks: 2, keptProgress: 0, other: 0 },
      spaceBytes: 0,
    },
  };

  it("is a yes or no that counts what leaves, with no way to add", () => {
    const asked = setup({ phase: "none" }, status).model().existing!;
    expect(asked.merge).toBeNull();
    expect(asked.device).toMatch(/3 games.*1 campaign.*2 decks/);
    expect(asked.account).toMatch(/as of its last sync/);
    expect(asked.backup).not.toBe("");
    expect(asked.cancel.detail).toMatch(/move waits/);
  });

  it("drops the size from an account whose size is not known", () => {
    const { move: _move, ...ordinary } = status;
    const asked = setup({ phase: "none" }, ordinary).model().existing!;
    expect(asked.account).toBe("The account already holds saves.");
    expect(asked.merge).not.toBeNull();
  });
});

describe("after a delivery", () => {
  const delivered = (...spec: Parameters<typeof items>): MoveState => parcel("delivered", "source", items(...spec));

  it("warns that an unfinished mission will be dealt again, only when one is among them", async () => {
    const plain = setup(delivered(["game", "delivered"]));
    await plain.read();
    plain.press({ type: "move", action: "remove" });
    expect(plain.model().confirm!.body).not.toMatch(/deal it again/);
    const state = delivered(["game", "delivered"]) as Exclude<MoveState, { phase: "none" | "finished" }>;
    const mission = setup({ ...state, items: [{ ...state.items[0]!, unfinishedMission: true }] });
    await mission.read();
    mission.press({ type: "move", action: "remove" });
    expect(mission.model().confirm!.body).toMatch(/deal it again/);
  });

  it("says which items were not confirmed, apart from conflicts, and offers them again in the other account", async () => {
    const list = items(["game", "delivered"], ["game", "waiting"]);
    const there = setup(parcel("delivered", "target", list));
    await there.read();
    const panel = there.model().move!;
    expect(panel.lines.join(" ")).toMatch(/1 item couldn't be confirmed/);
    expect(panel.lines.join(" ")).not.toMatch(/different save/);
    expect(panel.buttons.map((b) => b.action)).toContain("deliver");
    const here = setup(parcel("delivered", "source", list));
    await here.read();
    expect(here.model().move!.buttons.map((b) => b.action)).toEqual(["remove", "keep"]);
  });
});

describe("the removal question", () => {
  const at = Date.UTC(2026, 0, 6, 12);

  it("says when they were in the other account and offers a backup that leaves it up", async () => {
    const state = parcel("delivered", "source", items(["game", "delivered"])) as Exclude<
      MoveState,
      { phase: "none" | "finished" }
    >;
    const t = setup({ ...state, confirmedAt: at });
    await t.read();
    t.press({ type: "move", action: "remove" });
    const confirm = t.model().confirm!;
    expect(confirm.body).toMatch(/in the other account on .*2026.*keep both/);
    expect(confirm.buttons.map((b) => b.key)).toEqual(["cancel", "backup", "ok"]);
    t.press({ type: "move", action: "backup" });
    // Pressed while the backup is being written: the question waits for it.
    t.press({ type: "confirm", answer: "ok" });
    expect(t.service.removeMoved).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(t.store.st.data.move.busy).toBeNull());
    expect(t.model().confirm!.body.length).toBeGreaterThan(confirm.body.length);
    t.press({ type: "confirm", answer: "ok" });
    await vi.waitFor(() => expect(t.service.removeMoved).toHaveBeenCalled());
  });
});

describe("dropping what was set aside", () => {
  const waiting = parcel("waiting", "signed-out") as Exclude<MoveState, { phase: "none" | "finished" }>;

  it("cancels at once when nothing could be lost", async () => {
    const t = setup(waiting);
    await t.read();
    await t.act("cancel");
    expect(t.service.cancel).toHaveBeenCalled();
  });

  it.each([
    ["something is only in the parcel", { onlyInParcel: 2 }, /2 of the saves.*only copy/],
    ["the first account was deleted", { sourceDeleted: true as const }, /has been deleted, so/],
  ])("asks first, with a backup, when %s", async (_name, extra, words) => {
    const t = setup({ ...waiting, ...extra });
    await t.read();
    expect(t.model().move!.lines.join(" ")).not.toMatch(/changes no save/);
    t.press({ type: "move", action: "cancel" });
    const confirm = t.model().confirm!;
    expect(confirm.body).toMatch(words);
    expect(confirm.buttons.map((b) => b.key)).toEqual(["cancel", "backup", "ok"]);
    expect(t.service.cancel).not.toHaveBeenCalled();
    t.press({ type: "confirm", answer: "ok" });
    await vi.waitFor(() => expect(t.service.cancel).toHaveBeenCalled());
  });

  it("answers the question on screen when another opens after it", async () => {
    const t = setup({ ...waiting, onlyInParcel: 1 });
    await t.read();
    t.press({ type: "move", action: "cancel" });
    t.press({ type: "sign-out-this" });
    expect(t.store.st.data.move.confirmDrop).toBeNull();
    t.press({ type: "confirm", answer: "ok" });
    expect(t.service.cancel).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(t.signOut).toHaveBeenCalled());
  });
});

describe("a save that never synced", () => {
  it("is named", () => {
    expect(moveFailureText("not-synced", "My deck")).toMatch(/"My deck"/);
  });
});

describe("setting aside's own sign-out", () => {
  it("is one that ends the session: no way to sign in leaves for a provider during it", async () => {
    const t = setup();
    const confirmWith = vi.fn(async () => undefined);
    let finish = (): void => undefined;
    t.signOut.mockImplementation(() => new Promise<undefined>((resolve) => (finish = () => resolve(undefined))));
    setAccountController({
      ...(accountController() as AccountController),
      confirmWith,
    } as unknown as AccountController);
    await t.read();
    await t.act("open");
    t.press({ type: "move-toggle", key: "game:g1" });
    t.press({ type: "move", action: "next" });
    t.press({ type: "move", action: "start" });
    await vi.waitFor(() => expect(t.signOut).toHaveBeenCalled());
    t.press({ type: "method-confirm-with", provider: "google" });
    expect(confirmWith).not.toHaveBeenCalled();
    finish();
    await vi.waitFor(() => expect(t.store.st.busy).toBe(false));
  });
});

describe("what a lost item is called", () => {
  it("is set aside, not staying in the first account", async () => {
    const state = parcel("delivered", "source", items(["game", "delivered"], ["game", "waiting"])) as Exclude<
      MoveState,
      { phase: "none" | "finished" }
    >;
    const t = setup({ ...state, onlyInParcel: 1 });
    await t.read();
    const lines = t.model().move!.lines.join(" ");
    expect(lines).toMatch(/kept aside/);
    expect(lines).not.toMatch(/stays in the first one/);
  });
});

describe("a removal that kept the parcel", () => {
  const report = {
    removed: ["g1"],
    kept: [{ id: "g2", reason: "not-proven" as const }],
    copied: { campaigns: 0, decks: 1 },
  };

  it("says what was removed and what stayed, and offers Remove only when it would do something", async () => {
    const state = parcel("delivered", "source", items(["game", "delivered"], ["game", "waiting"])) as Exclude<
      MoveState,
      { phase: "none" | "finished" }
    >;
    const t = setup({ ...state, report, removable: 0, onlyInParcel: 1 });
    await t.read();
    const panel = t.model().move!;
    expect(panel.lines.join(" ")).toMatch(/Removed 1 game.*Rhino g2 stayed/);
    expect(panel.buttons.map((b) => b.action)).toEqual(["keep"]);
    const more = setup({ ...state, removable: 1 });
    await more.read();
    expect(more.model().move!.buttons.map((b) => b.action)).toContain("remove");
  });

  it("is about the first account, so the other one does not show it", async () => {
    for (const phase of ["waiting", "delivered"] as const) {
      const state = parcel(phase, "target", items(["game", "delivered"], ["game", "waiting"])) as Exclude<
        MoveState,
        { phase: "none" | "finished" }
      >;
      const t = setup({ ...state, report });
      await t.read();
      expect(t.model().move!.lines.join(" ")).not.toMatch(/Removed|stayed|still in this account/);
    }
  });

  it("no longer says a game couldn't be confirmed once it has arrived, and says why nothing can be removed", async () => {
    const state = parcel("delivered", "source", items(["game", "delivered"], ["game", "delivered"])) as Exclude<
      MoveState,
      { phase: "none" | "finished" }
    >;
    const ids = state.items.map((item) => item.id);
    const all = setup({ ...state, report: { ...report, removed: [], kept: [{ id: ids[1]!, reason: "not-proven" }] } });
    await all.read();
    expect(all.model().move!.lines.join(" ")).not.toMatch(/couldn't be confirmed/);
    const none = setup({ ...state, removable: 0 });
    await none.read();
    expect(none.model().move!.lines.join(" ")).toMatch(/None of the games can be removed/);
    const gone = setup({ ...state, removable: 0, report: { ...report, removed: ids, kept: [] } });
    await gone.read();
    expect(gone.model().move!.lines.join(" ")).not.toMatch(/None of the games|Remove the moved games/);
  });
});
