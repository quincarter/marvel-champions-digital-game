import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { ModStoreFlow } from "./flow.js";
import { buildModStorePage } from "./page-model.js";
import { settingsSheetOf } from "./settings-sheet.js";
import { ModStoreController, type ModStoreHooks } from "./store-controller.js";

// The page model, the pictures, the reference sheet's face and the saved flag draw and read through the UI kit and the
// browser; nothing here draws.
vi.mock("./page-model.js", () => ({ buildModStorePage: vi.fn() }));
vi.mock("./notice-portraits.js", () => ({ preloadPortraits: vi.fn(async () => undefined) }));
vi.mock("./detail.js", () => ({
  hoverKeyOf: (cardId: string, face: unknown) => `${cardId}:${(face as { kind?: string } | undefined)?.kind ?? ""}`,
}));
vi.mock("../../art/art-source.js", () => ({ defaultFaceFor: () => ({ kind: "front" }) }));
// The real controller (one test) reaches IndexedDB, the packs in the game and the unlocks through these.
vi.mock("../../packs/active-packs.js", () => ({ sharedPackStore: () => ({}) }));
vi.mock("../../progression/progression.js", () => ({ refreshUnlocks: vi.fn() }));
vi.mock("../../content/pool.js", () => ({ currentCardsById: () => new Map([["pool-card", {}]]) }));
vi.mock("../../ui/generated-card-face.js", () => ({
  faceModelOf: (record: { name: string }) => ({ name: record.name, typeLine: "Hero", stats: [], rulesText: "Rules." }),
  statLineOf: () => "",
}));
const seen = vi.hoisted(() => ({ value: false, remembered: vi.fn() }));
vi.mock("../../platform/mod-notice-seen.js", () => ({
  modNoticeSeen: () => seen.value,
  rememberModNoticeSeen: seen.remembered,
}));
const links = vi.hoisted(() => ({
  drive: "",
  discord: "",
  open: vi.fn(),
  checked: vi.fn(async (_url: string) => true),
}));
vi.mock("../../platform/platform.js", () => ({ openExternal: links.open, openExternalChecked: links.checked }));
vi.mock("../../site/site-urls.js", () => ({
  get FAN_CONTENT_DISCORD_URL() {
    return links.discord;
  },
  get FAN_PACKS_DRIVE_URL() {
    return links.drive;
  },
}));
const sheet = vi.hoisted(() => ({
  gear: vi.fn((id: string) => (id === "p1" ? { pack: id, label: "Mod settings" } : null)),
}));
vi.mock("./settings-sheet.js", () => ({ gearOf: sheet.gear, settingsSheetOf: vi.fn() }));
const saved = vi.hoisted(() => ({ apply: vi.fn(() => true) }));
vi.mock("../extras/mod-setting.js", () => ({ applyModSetting: saved.apply }));
const report = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("../report-button.js", () => ({ openReportIssue: report.open }));

function setup(data: Record<string, string> = {}, padded = false, realCtl?: ModStoreController) {
  let hooks: ModStoreHooks | null = null;
  const detach = vi.fn();
  const ctl = {
    filter: { text: "", tags: [], creator: null, sort: "name" },
    packId: "p1" as string | null,
    begin: vi.fn(),
    attach: vi.fn((given: ModStoreHooks) => {
      hooks = given;
      return detach;
    }),
    load: vi.fn(async () => undefined),
    back: vi.fn(() => hooks!.leave()),
    stepTab: vi.fn(),
    setFilter: vi.fn(),
    toggleFinders: vi.fn(() => true),
    stopRun: vi.fn(),
    installAll: vi.fn(async () => undefined),
    installSelected: vi.fn(async () => undefined),
    startSelecting: vi.fn(),
    cancelSelecting: vi.fn(),
    toggleSelect: vi.fn(),
    selectAllShown: vi.fn(),
    selectNone: vi.fn(),
    showFailedInstalls: vi.fn(),
    refuseLink: vi.fn(),
    rereadInstalled: vi.fn(async () => undefined),
    pressLink: vi.fn(() => 1),
  };
  const st = {
    ctl,
    notice: null as null | { onClose?: () => void },
    detail: null as unknown,
    leaving: false,
    settings: null as string | null,
  };
  const store = { st: realCtl ? { ...st, ctl: realCtl } : st, changed: vi.fn() };
  const leave = vi.fn();
  const launch = vi.fn();
  let active = false;
  const focusKey = vi.fn();
  const focusSearch = vi.fn();
  const waiting: ((drawn: boolean) => void)[] = [];
  const afterDraw = vi.fn(() => new Promise<boolean>((resolve) => waiting.push(resolve)));
  const timers: (() => void)[] = [];
  const flow = new ModStoreFlow({
    host: { leave, launch, isActive: () => active } as never,
    store: store as never,
    data,
    pictures: {} as never,
    focus: { focused: () => (padded ? "tile:p1" : null), focusKey },
    view: { focusSearch, scrollList: vi.fn() },
    afterDraw,
    later: (_ms, run) => void timers.push(run),
  });
  return {
    flow,
    st,
    ctl,
    store,
    leave,
    launch,
    focusKey,
    focusSearch,
    detach,
    hooks: () => hooks!,
    drawn: (value = true) => waiting.splice(0).forEach((resolve) => resolve(value)),
    fire: () => timers.splice(0).forEach((run) => run()),
    inspectUp: (value: boolean) => (active = value),
  };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

beforeEach(() => {
  seen.value = false;
  seen.remembered.mockClear();
  report.open.mockClear();
});

describe("ModStoreFlow", () => {
  it("opens the controller on the visit's start and hands it the page's hooks, which the visit gives back", () => {
    const s = setup({ catalogUrl: "https://example.test/catalog.json", packId: "p1" });
    const off = s.flow.start();
    expect(s.ctl.begin).toHaveBeenCalledWith({ catalogUrl: "https://example.test/catalog.json", packId: "p1" });
    expect(s.ctl.attach).toHaveBeenCalledTimes(1);
    off();
    expect(s.detach).toHaveBeenCalledTimes(1);
  });

  it("Back from the list leaves for the Title once, or for the screen that sent the player here", () => {
    const title = setup();
    title.flow.start();
    title.flow.heard({ type: "back" });
    title.flow.cancel();
    expect(title.leave).toHaveBeenCalledTimes(1);
    expect(title.leave).toHaveBeenCalledWith(SCENES.title);
    const lobby = setup({ returnTo: SCENES.roomLobby });
    lobby.flow.start();
    lobby.flow.cancel();
    expect(lobby.leave).toHaveBeenCalledWith(SCENES.roomLobby);
  });

  it("presses after Back was pressed do nothing", () => {
    const s = setup();
    s.flow.start();
    s.flow.heard({ type: "back" });
    s.flow.heard({ type: "tab", tab: "heroes" });
    s.flow.heard({ type: "about" });
    s.flow.search("hulk");
    expect(s.st.notice).toBeNull();
    expect(s.ctl.setFilter).not.toHaveBeenCalled();
  });

  it("opens the heads-up once, and gives Got it the focus when the draw that shows it has settled", async () => {
    const s = setup();
    s.flow.showNotice();
    s.flow.showNotice();
    expect(s.st.notice).not.toBeNull();
    expect(s.store.changed).toHaveBeenCalledTimes(1);
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledTimes(1);
    expect(s.focusKey).toHaveBeenCalledWith("close");
  });

  it("a heads-up whose page went before the draw moves no focus", async () => {
    const s = setup();
    s.flow.showNotice();
    s.drawn(false);
    await flush();
    expect(s.focusKey).not.toHaveBeenCalled();
  });

  it("answering the heads-up remembers it, runs what it held back, and Report a problem opens the report tool", () => {
    const s = setup();
    const onClose = vi.fn();
    s.flow.showNotice(onClose);
    s.flow.heard({ type: "notice", answer: "close" });
    expect(s.st.notice).toBeNull();
    expect(seen.remembered).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(report.open).not.toHaveBeenCalled();
    s.flow.showNotice();
    s.flow.heard({ type: "notice", answer: "report" });
    expect(report.open).toHaveBeenCalledTimes(1);
  });

  it("B answers the heads-up before it goes back, and the tabs stay put under it", () => {
    const s = setup();
    s.flow.start();
    s.flow.showNotice();
    s.flow.stepTab(1);
    expect(s.ctl.stepTab).not.toHaveBeenCalled();
    s.flow.cancel();
    expect(s.st.notice).toBeNull();
    expect(s.ctl.back).not.toHaveBeenCalled();
    s.flow.stepTab(-1);
    expect(s.ctl.stepTab).toHaveBeenCalledWith(-1);
    s.flow.cancel();
    expect(s.ctl.back).toHaveBeenCalledTimes(1);
  });

  it("the first-visit heads-up opens only while it is still unseen, once its portraits are in", () => {
    const due = setup();
    expect(due.flow.noticePortraits()).not.toBeNull();
    due.flow.openFirstNotice();
    expect(due.st.notice).not.toBeNull();
    seen.value = true;
    const answered = setup();
    expect(answered.flow.noticePortraits()).toBeNull();
    answered.flow.openFirstNotice();
    expect(answered.st.notice).toBeNull();
  });

  it("the bar's install side and a tile in Select mode go to the controller; Stop stops either run", () => {
    const s = setup();
    s.flow.start();
    s.flow.heard({ type: "bulk", action: "install-all" });
    s.flow.heard({ type: "bulk", action: "select" });
    s.flow.heard({ type: "toggle-select", id: "p1" });
    s.flow.heard({ type: "bulk", action: "select-all" });
    s.flow.heard({ type: "bulk", action: "select-none" });
    s.flow.heard({ type: "bulk", action: "install-selected" });
    s.flow.heard({ type: "bulk", action: "select-cancel" });
    s.flow.heard({ type: "bulk", action: "show-failed-installs" });
    s.flow.heard({ type: "update-all", action: "stop" });
    expect(s.ctl.installAll).toHaveBeenCalledTimes(1);
    expect(s.ctl.startSelecting).toHaveBeenCalledTimes(1);
    expect(s.ctl.toggleSelect).toHaveBeenCalledWith("p1");
    expect(s.ctl.selectAllShown).toHaveBeenCalledTimes(1);
    expect(s.ctl.selectNone).toHaveBeenCalledTimes(1);
    expect(s.ctl.installSelected).toHaveBeenCalledTimes(1);
    expect(s.ctl.cancelSelecting).toHaveBeenCalledTimes(1);
    expect(s.ctl.showFailedInstalls).toHaveBeenCalledTimes(1);
    expect(s.ctl.stopRun).toHaveBeenCalledTimes(1);
  });

  it("a pad player is put on the button that takes the pressed one's place, and a mouse player is not moved", async () => {
    const pad = setup({}, true);
    pad.flow.start();
    pad.flow.heard({ type: "bulk", action: "select" });
    pad.drawn();
    await flush();
    expect(pad.focusKey).toHaveBeenLastCalledWith("bulk-select-toggle");
    pad.flow.heard({ type: "bulk", action: "select-cancel" });
    pad.drawn();
    await flush();
    expect(pad.focusKey).toHaveBeenLastCalledWith("bulk-select");
    pad.flow.heard({ type: "bulk", action: "install-all" });
    pad.drawn();
    await flush();
    expect(pad.focusKey).toHaveBeenLastCalledWith("update-all");
    pad.flow.heard({ type: "bulk", action: "install-selected" });
    pad.drawn();
    await flush();
    expect(pad.focusKey).toHaveBeenCalledTimes(4);
    const mouse = setup();
    mouse.flow.start();
    for (const action of ["select", "select-cancel", "install-all", "install-selected"] as const)
      mouse.flow.heard({ type: "bulk", action });
    mouse.drawn();
    await flush();
    expect(mouse.focusKey).not.toHaveBeenCalled();
  });

  it("the search box narrows the grid only when its text changed", () => {
    const s = setup();
    s.flow.search("");
    expect(s.ctl.setFilter).not.toHaveBeenCalled();
    s.flow.search("hulk");
    expect(s.ctl.setFilter).toHaveBeenCalledWith(expect.objectContaining({ text: "hulk" }));
  });

  it("a phone's magnifier puts the caret in the search box once the finders have drawn, and not when the page went", async () => {
    const s = setup();
    s.flow.heard({ type: "toggle-finders" });
    expect(s.focusSearch).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusSearch).toHaveBeenCalledTimes(1);
    s.flow.heard({ type: "toggle-finders" });
    s.drawn(false);
    await flush();
    expect(s.focusSearch).toHaveBeenCalledTimes(1);
  });

  it("the controller's focus (Back from a pack's page to its tile) waits for the draw and moves nothing for a page that went", async () => {
    const s = setup();
    s.flow.start();
    s.hooks().focusKey("tile:p1");
    expect(s.focusKey).not.toHaveBeenCalled();
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("tile:p1");
    s.hooks().focusKey("tab:all");
    s.drawn(false);
    await flush();
    expect(s.focusKey).toHaveBeenCalledTimes(1);
  });

  it("a picture or a progress report redraws once per frame, however many arrive", () => {
    const s = setup();
    s.flow.start();
    s.hooks().drawSoon();
    s.hooks().drawSoon();
    s.flow.redrawSoon();
    expect(s.store.changed).not.toHaveBeenCalled();
    s.fire();
    expect(s.store.changed).toHaveBeenCalledTimes(1);
    s.hooks().drawSoon();
    s.fire();
    expect(s.store.changed).toHaveBeenCalledTimes(2);
  });

  it("a tap on a pool card opens Inspect on it; a pack's own card opens a reference sheet", () => {
    const s = setup();
    const records = new Map([
      ["pool-card", { id: "pool-card", name: "Pool" }],
      ["own-card", { id: "own-card", name: "Own" }],
    ]);
    s.st.detail = {
      records,
      byKey: new Map([
        ["a", { cardId: "pool-card" }],
        ["b", { cardId: "own-card" }],
      ]),
      cards: new Map(),
      artOf: () => null,
    };
    s.flow.heard({ type: "card", key: "a" });
    expect(s.launch).toHaveBeenLastCalledWith(SCENES.inspect, {
      card: { cardId: "pool-card", face: { kind: "front" } },
    });
    s.flow.heard({ type: "card", key: "b" });
    expect(s.launch).toHaveBeenLastCalledWith(
      SCENES.inspect,
      expect.objectContaining({ reference: expect.objectContaining({ title: "Own" }) }),
    );
  });

  it("the footer's links open the fan-content Discord and the Drive folder, and nothing while an address is empty", () => {
    links.open.mockClear();
    const s = setup();
    s.flow.heard({ type: "link", id: "discord" });
    s.flow.heard({ type: "link", id: "drive" });
    expect(links.open).not.toHaveBeenCalled();
    links.discord = "https://discord.test/fans";
    s.flow.heard({ type: "link", id: "discord" });
    expect(links.open).toHaveBeenCalledWith("https://discord.test/fans");
    links.discord = "";
    links.open.mockClear();
    links.drive = "https://drive.test/folder";
    s.flow.heard({ type: "link", id: "drive" });
    expect(links.open).toHaveBeenCalledWith("https://drive.test/folder");
    links.drive = "";
  });

  it("a pack's own link opens outside the game only when it is an https address, by its normalised href", () => {
    links.checked.mockClear();
    const s = setup();
    for (const url of ["http://example.com/", "javascript:alert(1)", "https:evil.com", "https://@evil.com/"])
      s.flow.heard({ type: "open-url", url });
    expect(links.checked).not.toHaveBeenCalled();
    s.flow.heard({ type: "open-url", url: "https://Discord.com/channels/1/2/3" });
    expect(links.checked).toHaveBeenCalledExactlyOnceWith("https://discord.com/channels/1/2/3");
  });

  it("a link the shell refuses is handed to the page to show its address", async () => {
    links.checked.mockResolvedValueOnce(false);
    const s = setup();
    s.flow.heard({ type: "open-url", url: "https://example.org/x" });
    s.ctl.pressLink.mockReturnValue(2); // a later press: the refusal still names the press it answers
    await Promise.resolve();
    await Promise.resolve();
    expect(s.ctl.refuseLink).toHaveBeenCalledExactlyOnceWith("https://example.org/x", 1);
  });

  it("a newer link press takes the place of what an earlier one said, even when its refusal comes late", async () => {
    const ctl = new ModStoreController();
    ctl.openPack("p1");
    const s = setup({}, false, ctl);
    const open = (url: string): void => s.flow.heard({ type: "open-url", url });

    links.checked.mockResolvedValueOnce(false);
    open("https://example.org/refused");
    await flush();
    expect(ctl.refusedLink).toBe("https://example.org/refused");
    open("https://example.org/opens");
    await flush();
    expect(ctl.refusedLink).toBeNull();

    let answer!: (opened: boolean) => void;
    links.checked.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    open("https://example.org/slow");
    open("https://example.org/opens");
    answer(false);
    await flush();
    expect(ctl.refusedLink).toBeNull();
  });

  it("the gear opens that pack's settings sheet and puts the focus in it once drawn; a pack with none opens nothing", async () => {
    const s = setup();
    s.ctl.packId = "x";
    s.flow.heard({ type: "mod-settings", pack: "x" });
    expect(s.st.settings).toBeNull();
    s.ctl.packId = "p1";
    s.flow.heard({ type: "mod-settings", pack: "p1" });
    expect(s.st.settings).toBe("p1");
    expect(s.flow.settingsOpen).toBe(true);
    s.drawn();
    await flush();
    expect(s.focusKey).toHaveBeenCalledWith("settings-close");
  });

  it("the sheet closes at the next build when its pack is no longer open or has no settings", () => {
    const s = setup();
    const size = { width: 800, height: 600 };
    vi.mocked(buildModStorePage).mockReturnValue({ detail: null } as never);
    vi.mocked(settingsSheetOf).mockReturnValue({} as never);
    s.flow.heard({ type: "mod-settings", pack: "p1" });
    s.flow.build(size, {} as never);
    expect(s.st.settings).toBe("p1");
    s.ctl.packId = "other";
    s.flow.build(size, {} as never);
    expect(s.st.settings).toBeNull();
    expect(s.flow.settingsOpen).toBe(false);
    s.ctl.packId = "p1";
    s.flow.heard({ type: "mod-settings", pack: "p1" });
    vi.mocked(settingsSheetOf).mockReturnValue(null);
    s.flow.build(size, {} as never);
    expect(s.st.settings).toBeNull();
  });

  it("a setting press saves through the shared handler and redraws, for the open pack only", () => {
    saved.apply.mockClear();
    const s = setup();
    s.flow.heard({ type: "mod-setting", pack: "p1", setting: "fast", value: true });
    expect(saved.apply).not.toHaveBeenCalled();
    s.flow.heard({ type: "mod-settings", pack: "p1" });
    s.store.changed.mockClear();
    s.flow.heard({ type: "mod-setting", pack: "p1", setting: "fast", value: true });
    expect(saved.apply).toHaveBeenCalledWith("p1", "fast", true);
    expect(s.store.changed).toHaveBeenCalledTimes(1);
  });

  it("Close, B and Back close the sheet before the page behind it, and the focus returns to the gear", async () => {
    const s = setup();
    for (const close of [
      () => s.flow.heard({ type: "mod-settings-close" }),
      () => s.flow.cancel(),
      () => s.flow.heard({ type: "back" }),
    ]) {
      s.flow.heard({ type: "mod-settings", pack: "p1" });
      s.focusKey.mockClear();
      close();
      expect(s.st.settings).toBeNull();
      s.drawn();
      await flush();
      expect(s.focusKey).toHaveBeenCalledWith("gear");
    }
    expect(s.ctl.back).not.toHaveBeenCalled();
    expect(s.leave).not.toHaveBeenCalled();
  });

  it("the heads-up does not open over the sheet", () => {
    const s = setup();
    s.flow.heard({ type: "mod-settings", pack: "p1" });
    s.flow.showNotice();
    expect(s.st.notice).toBeNull();
  });

  it("a hold on a picture opens Inspect, and none while Inspect is already up", () => {
    const s = setup();
    s.flow.inspectHeld("pool-card", undefined);
    expect(s.launch).toHaveBeenCalledWith(SCENES.inspect, { card: { cardId: "pool-card", face: { kind: "front" } } });
    s.launch.mockClear();
    s.inspectUp(true);
    s.flow.inspectHeld("pool-card", undefined);
    expect(s.launch).not.toHaveBeenCalled();
    s.inspectUp(false);
    s.flow.inspectHeld("unknown-card", undefined);
    expect(s.launch).not.toHaveBeenCalled();
  });
});

describe("the other devices' mods offer", () => {
  it("opens Save data on the synced mods, then reads what is installed once the page is live again", () => {
    const { flow, ctl, launch } = setup();
    flow.pageLive();
    expect(ctl.rereadInstalled).not.toHaveBeenCalled();
    flow.heard({ type: "synced-mods" });
    expect(launch).toHaveBeenCalledWith(SCENES.saveData, { syncedMods: true });
    flow.pageLive();
    flow.pageLive();
    expect(ctl.rereadInstalled).toHaveBeenCalledTimes(1);
  });
});
