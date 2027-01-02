import { describe, expect, it } from "vitest";
import { composePause, pauseModeOf } from "../pause-compose";
import type { PauseContext } from "../pause-context.types";
import { cardSizeRowInfoOf } from "../../../view/settings-rows";
import { defaultSettings } from "../../../settings";

const context = (over: Partial<PauseContext> = {}): PauseContext => ({
  mode: "wide",
  hasGame: true,
  status: "Round 2 · player phase · Spider-Man",
  blindLines: [],
  roomConnection: "",
  roomPeople: [],
  adjusted: false,
  seatGame: false,
  roomChat: false,
  manualAdjustOn: false,
  adjustLabel: "Manual adjust",
  quitLabel: "Save & quit",
  concedeSentence: "Concede?",
  confirmingConcede: false,
  logExpanded: false,
  quickExpanded: false,
  guidedRunActive: false,
  watchLinkLabel: null,
  showHandLabel: null,
  seatMoveLabel: null,
  passwordLabel: null,
  roomHost: null,
  roomOpen: false,
  quickRows: [
    { id: "glossary", title: "Keyword glossary", detail: "2 terms", enabled: true },
    { id: "music", title: "Music", detail: "", compact: true, enabled: true },
  ],
  query: "",
  searching: false,
  results: null,
  settingRows: [],
  tableRows: [],
  cardSize: cardSizeRowInfoOf(defaultSettings()),
  guideRows: [],
  entries: [
    {
      id: "stunned",
      displayName: "Stunned",
      definition: "d",
      citeLabel: "",
      playerCiteLabel: "",
      unverified: false,
      cardRefs: [{ cardId: "rhino", name: "Rhino" }],
    },
    {
      id: "guard",
      displayName: "Guard",
      definition: "g",
      citeLabel: "",
      playerCiteLabel: "",
      unverified: false,
      cardRefs: [],
    },
  ],
  logLines: [
    { id: "a", ref: "R1.1", round: 1, text: "Round begins", tags: [], voice: "scenario" },
    { id: "b", ref: "R1.2", round: 1, text: "Spider-Man attacks", tags: [], voice: "player" },
  ],
  undoable: new Map([["b", 1]]),
  cancelGlyph: undefined,
  tableView: false,
  ...over,
});

describe("composePause with Move to another device (#886)", () => {
  it("adds the menu item and its focus stop only when this device holds a seat that can move", () => {
    const off = composePause(context());
    expect(off.model.menu.map((item) => item.id)).not.toContain("seat-move");
    expect(off.order).not.toContain("seat-move");
    const on = composePause(context({ seatMoveLabel: "Move to another device" }));
    const item = on.model.menu.find((entry) => entry.id === "seat-move");
    expect(item?.label).toBe("Move to another device");
    expect(on.order).toContain("seat-move");
  });
});

describe("composePause while a room server waits for its password (#1457)", () => {
  it.each(["wide", "phone"] as const)(
    "offers it right after Resume (%s), also to the keyboard, until it is in",
    (mode) => {
      const on = composePause(context({ mode, passwordLabel: "Enter the password" }));
      const at = on.model.menu.findIndex((item) => item.id === "resume");
      expect(on.model.menu[at + 1]).toMatchObject({ id: "server-password", label: "Enter the password" });
      expect(on.order[on.order.indexOf("resume") + 1]).toBe("server-password");
      const off = composePause(context({ mode }));
      expect(off.model.menu.map((item) => item.id)).not.toContain("server-password");
      expect(off.order).not.toContain("server-password");
    },
  );
});

describe("composePause", () => {
  it("picks the phone sheet below 700 and the two panels from there up", () => {
    expect(pauseModeOf(375)).toBe("phone");
    expect(pauseModeOf(699)).toBe("phone");
    expect(pauseModeOf(700)).toBe("wide");
    expect(pauseModeOf(860)).toBe("wide");
  });

  it("builds the wide menu with Concede pinned at the foot and Manual adjust only when it is on", () => {
    const off = composePause(context()).model.menu;
    expect(off.map((item) => item.id)).toEqual([
      "resume",
      "full-game-log",
      "rules-reference",
      "settings",
      "stats",
      "save-quit",
      "music",
      "report",
      "concede",
    ]);
    expect(off.at(-1)!.foot).toBe(true);
    const on = composePause(context({ manualAdjustOn: true, guidedRunActive: true, watchLinkLabel: "Copy link" })).model
      .menu;
    expect(on.map((item) => item.id)).toContain("manual-adjust");
    expect(on.map((item) => item.id)).toContain("guide-stop-tutorial");
    expect(on.map((item) => item.id)).toContain("watch-link");
  });

  it("lists every keyword (status cards by tone), the newest log line first, and marks the undoable ones", () => {
    const { model, order } = composePause(context());
    expect(model.rules.entries.map((entry) => [entry.id, entry.tone])).toEqual([
      ["stunned", "stunned"],
      ["guard", "plain"],
    ]);
    expect(model.rules.entries[0]!.tail).toEqual({ text: expect.stringContaining("Rhino"), cardId: "rhino" });
    expect(model.log.lines.map((line) => [line.id, line.stop])).toEqual([
      ["b", "moment:b"],
      ["a", null],
    ]);
    expect(order).toEqual(expect.arrayContaining(["resume", "concede", "search", "keyword:stunned", "moment:b"]));
    expect(order.indexOf("keyword:stunned")).toBeLessThan(order.indexOf("moment:b"));
  });

  it("names every character holding a status, and one card for a keyword", () => {
    const [stunned, guard] = context().entries;
    const refs = [
      { cardId: "rhino", name: "Rhino" },
      { cardId: "shocker", name: "Shocker" },
    ] as unknown as NonNullable<typeof stunned>["cardRefs"];
    const { model } = composePause(
      context({
        entries: [
          { ...stunned!, cardRefs: refs },
          { ...guard!, cardRefs: refs },
        ],
      }),
    );
    expect(model.rules.entries.map((entry) => entry.tail?.text)).toEqual(["On Rhino and Shocker.", "On Rhino."]);
  });

  it("shows only the compact Reference cells until the toggle opens the rest, and the phone's footer and close", () => {
    const shut = composePause(context({ mode: "phone" }));
    expect(shut.model.quick.rows.map((row) => row.stop)).toEqual(["quick:music"]);
    expect(shut.model.quick.toggle.open).toBe(false);
    expect(shut.model.menu.map((item) => item.id)).toEqual(["resume", "save-quit", "concede"]);
    expect(shut.model.header.close).not.toBeNull();
    const open = composePause(context({ mode: "phone", quickExpanded: true }));
    expect(open.model.quick.rows.map((row) => row.variant)).toEqual(["compact", "panel"]);
    expect(open.order.slice(0, 4)).toEqual(["close", "search", "quick-toggle", "quick:music"]);
  });

  it("opens the confirm with the seat's wording, and ends the order with its two buttons", () => {
    const wide = composePause(context({ confirmingConcede: true }));
    expect(wide.model.confirm).toEqual({ sentence: "Concede?", yes: expect.any(String), cancel: expect.any(String) });
    expect(wide.order).toContain("concede-confirm-yes");
    expect(wide.order).not.toContain("concede");
  });

  it("says it is searching until the worker answers, then groups the results and ends Rules with the glossary row", () => {
    const waiting = composePause(context({ searching: true, query: "gu" })).model;
    expect(waiting.results!.groups).toEqual([]);
    expect(waiting.results!.note).not.toBe("");
    const none = composePause(context({ searching: true, query: "gu", results: [] }));
    expect(none.model.results!.note).not.toBe("");
    expect(none.model.results!.groups.map((g) => g.rows.length)).toEqual([1]);
    expect(none.order).toContain("result:pause-glossary-search");
  });

  describe("the host's Room section (#884)", () => {
    const roomHost = {
      heading: "Room",
      coHosts: {
        heading: "Co-hosts",
        note: "",
        rows: [
          {
            stop: "room:cohost:s2",
            title: "Ana",
            detail: "",
            selected: false,
            disabled: false,
            action: { type: "room-host" as const, id: "cohost:s2" },
          },
        ],
      },
      handOver: { heading: "Hand over", note: "", busy: false, rows: [], confirm: null },
    };

    it("adds a Room button for the host, and none otherwise", () => {
      expect(composePause(context()).model.menu.map((i) => i.id)).not.toContain("room");
      const wide = composePause(context({ roomHost })).model.menu.map((i) => i.id);
      expect(wide.slice(0, 3)).toEqual(["resume", "full-game-log", "room"]);
      const phone = composePause(context({ mode: "phone", roomHost })).model.menu.map((i) => i.id);
      expect(phone).toEqual(["resume", "room", "save-quit", "concede"]);
    });

    it("draws the section only while open, and its stops replace the keywords or the Table rows", () => {
      expect(composePause(context({ roomHost })).model.room).toBeNull();
      const wide = composePause(context({ roomHost, roomOpen: true }));
      expect(wide.model.room).toBe(roomHost);
      expect(wide.order).toContain("room");
      expect(wide.order.slice(-2)).toEqual(["search", "room:cohost:s2"]);
      const phone = composePause(context({ mode: "phone", roomHost, roomOpen: true }));
      expect(phone.order).toContain("room:cohost:s2");
      expect(phone.order.some((key) => key.startsWith("table:"))).toBe(false);
    });
  });
});

describe("composePause with the Mission guide (#1678)", () => {
  it("adds it under the rules reference, on screen and in the route, only for a game with a scenario", () => {
    const off = composePause(context());
    expect(off.model.menu.map((item) => item.id)).not.toContain("mission-guide");
    expect(off.order).not.toContain("mission-guide");
    const on = composePause(context({ missionGuide: true }));
    const ids = on.model.menu.map((item) => item.id);
    expect(ids.indexOf("mission-guide")).toBe(ids.indexOf("rules-reference") + 1);
    expect(on.order.indexOf("mission-guide")).toBe(on.order.indexOf("rules-reference") + 1);
  });
});

describe("composePause's route for the keyboard and a controller", () => {
  const roomHost = { heading: "Room", coHosts: null, handOver: null } as unknown as PauseContext["roomHost"];
  const everything: Partial<PauseContext> = {
    tableView: true,
    manualAdjustOn: true,
    guidedRunActive: true,
    missionGuide: true,
    watchLinkLabel: "Copy link",
    showHandLabel: "Show my hand",
    seatMoveLabel: "Move to another device",
    passwordLabel: "Enter the password",
    roomHost,
  };

  it.each(["wide", "phone"] as const)("stops at every button of the menu, in the order drawn (%s)", (mode) => {
    const { model, order } = composePause(context({ mode, ...everything }));
    const menu = model.menu.map((item) => item.id as string);
    expect(menu).toContain("table-view");
    const from = order.indexOf(menu[0]!);
    expect(order.slice(from, from + menu.length)).toEqual(menu);
  });
});
