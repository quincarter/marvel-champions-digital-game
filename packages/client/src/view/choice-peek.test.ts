import { describe, expect, it } from "vitest";
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";
import {
  CHOICE_PEEK_STRIP,
  decisionAfterLogShut,
  decisionLogPress,
  choiceCollapseButtonRect,
  choicePeekBannerLayout,
  choicePeekButtonRect,
  choicePeekLabel,
  choicePeeking,
  peekBanner,
  setPeekBanner,
  defendHeaderControls,
  noteTableLogShut,
  onPeekTableDockChange,
  onTableLogLineChange,
  onTableLogShut,
  peekLogPress,
  bannerStepBackToLog,
  peekTableDock,
  peekViewportClearOf,
  setPeekTableDock,
  setTableLogLine,
  tableLogLine,
} from "./choice-peek.js";

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("choicePeekBannerLayout: the banner a peeking sheet leaves at the foot of the screen (#231)", () => {
  const cases: readonly [string, Rect, "phone" | "desktop"][] = [
    ["phone", { x: 0, y: 0, width: 390, height: 844 }, "phone"],
    ["desktop", { x: 0, y: 0, width: 1440, height: 980 }, "desktop"],
  ];
  for (const [name, viewport, formFactor] of cases) {
    it(`${name}: on screen, at the foot, with full-size MOVE and BACK beside the one-line question`, () => {
      const layout = choicePeekBannerLayout(viewport, formFactor);
      expect(inside(layout.banner, viewport)).toBe(true);
      expect(layout.banner.y + layout.banner.height).toBeGreaterThan(viewport.height - 20);
      expect(inside(layout.back, layout.banner)).toBe(true);
      expect(inside(layout.text, layout.banner)).toBe(true);
      expect(overlaps(layout.text, layout.back)).toBe(false);
      expect(layout.back.height).toBeGreaterThanOrEqual(hit.target);
      expect(layout.move.height).toBeGreaterThanOrEqual(hit.target);
      expect(inside(layout.move, layout.banner)).toBe(true);
      expect(layout.banner.height).toBeLessThan(60);
    });
  }
});

describe("the sheet's own PEEK AT TABLE and COLLAPSE", () => {
  it("the title bar's controls sit inside the bar, left of the edge they are given", () => {
    const bar: Rect = { x: 100, y: 200, width: 900, height: 38 };
    const peek = choicePeekButtonRect(bar, 990, false);
    const collapse = choiceCollapseButtonRect(bar, peek.x - 8);
    for (const rect of [peek, collapse]) expect(inside(rect, bar)).toBe(true);
    expect(overlaps(peek, collapse)).toBe(false);
    expect(peek.x + peek.width).toBe(990);
  });

  it("a phone's thumb strip holds a full-size control", () => {
    expect(CHOICE_PEEK_STRIP - 8).toBeGreaterThanOrEqual(hit.target);
  });

  it("the label is short in a phone's title bar", () => {
    expect(choicePeekLabel(true)).toBe("Peek ▾");
    expect(choicePeekLabel(false)).toBe("Peek at table ▾");
  });

  it("says when a sheet is peeking, for the table's hover popover", () => {
    const banner = { x: 360, y: 836, width: 720, height: 56 };
    setPeekBanner(banner);
    expect(choicePeeking()).toBe(true);
    expect(peekBanner()).toEqual(banner);
    setPeekBanner(null);
    expect(choicePeeking()).toBe(false);
  });
});

describe("defendHeaderControls: the full-screen defend sheet over the docked phase", () => {
  const header: Rect = { x: 0, y: 0, width: 390, height: 70 };

  it("draws nothing it is not offered, and leaves the header to the title", () => {
    expect(defendHeaderControls(header, { peek: false, collapse: false, phone: true })).toEqual({
      peek: null,
      collapse: null,
      left: null,
    });
  });

  it("PEEK AT TABLE left of COLLAPSE at the header's right end, inside it and apart", () => {
    const controls = defendHeaderControls(header, { peek: true, collapse: true, phone: true });
    expect(controls.peek && controls.collapse).toBeTruthy();
    for (const rect of [controls.peek!, controls.collapse!]) expect(inside(rect, header)).toBe(true);
    expect(overlaps(controls.peek!, controls.collapse!)).toBe(false);
    expect(controls.peek!.x).toBeLessThan(controls.collapse!.x);
    expect(controls.left).toBe(controls.peek!.x);
  });
});

describe("the peek banner keeps clear of the open game log (issue #1511)", () => {
  const viewport: Rect = { x: 0, y: 0, width: 1440, height: 980 };
  const log: Rect = { x: 920, y: 44, width: 520, height: 936 };

  it("on the long table the banner lays out left of the log docked down the right side", () => {
    expect(peekViewportClearOf(viewport, log)).toEqual({ x: 0, y: 0, width: 920, height: 980 });
    for (const edge of ["bottom", "top"] as const) {
      expect(overlaps(choicePeekBannerLayout(viewport, "desktop", edge, 0, log).banner, log), edge).toBe(false);
    }
    expect(overlaps(choicePeekBannerLayout(viewport, "desktop").banner, log), "it used to reach under the log").toBe(
      true,
    );
  });

  it("on a tabbed layout the banner keeps below the log in the tab area, at either edge", () => {
    expect(peekViewportClearOf(viewport, null)).toBe(viewport);
    const cases: readonly [Rect, "phone" | "phoneLandscape", Rect][] = [
      [{ x: 0, y: 0, width: 390, height: 844 }, "phone", { x: 0, y: 120, width: 390, height: 500 }],
      [{ x: 0, y: 0, width: 860, height: 360 }, "phoneLandscape", { x: 0, y: 44, width: 860, height: 200 }],
    ];
    for (const [screen, formFactor, tabLog] of cases) {
      for (const edge of ["bottom", "top"] as const) {
        const layout = choicePeekBannerLayout(screen, formFactor, edge, 0, tabLog);
        expect(overlaps(layout.banner, tabLog), `${formFactor} ${edge}`).toBe(false);
        expect(inside(layout.back, screen)).toBe(true);
      }
      expect(overlaps(choicePeekBannerLayout(screen, formFactor, "top").banner, tabLog), "the top edge used to").toBe(
        true,
      );
    }
  });

  it("tells the sheet when the log opens, moves or shuts, and not for the same rect again", () => {
    let calls = 0;
    const off = onPeekTableDockChange(() => calls++);
    setPeekTableDock(log);
    setPeekTableDock({ ...log });
    expect(calls).toBe(1);
    expect(peekTableDock()).toEqual(log);
    setPeekTableDock({ ...log, x: 900 });
    setPeekTableDock(null);
    expect(calls).toBe(3);
    off();
    setPeekTableDock(log);
    expect(calls).toBe(3);
    setPeekTableDock(null);
  });
});

describe("the log's key and line under a decision (issue #1514)", () => {
  it("goes to the villain phase's log over the phase, nowhere on a sheet with no way to the table", () => {
    expect(decisionLogPress({ villainPhase: true, canPeekTable: false, peeking: false })).toBe("phase");
    expect(decisionLogPress({ villainPhase: false, canPeekTable: false, peeking: false })).toBe("none");
  });

  it("steps a full sheet aside for the log, and toggles the log once the sheet peeks", () => {
    expect(decisionLogPress({ villainPhase: false, canPeekTable: true, peeking: false })).toBe("openAndPeek");
    expect(decisionLogPress({ villainPhase: false, canPeekTable: true, peeking: true })).toBe("toggle");
  });

  it("brings the decision back only when the log's own controls shut a log its key opened", () => {
    expect(decisionAfterLogShut({ peekForLog: true, cause: "control" })).toBe("back");
    // A tab picked over the log on a phone: the player asked for that tab, the peek stays.
    expect(decisionAfterLogShut({ peekForLog: true, cause: "tab" })).toBe("forget");
    // A manual PEEK AT TABLE stays put whatever shuts the log.
    expect(decisionAfterLogShut({ peekForLog: false, cause: "control" })).toBe("stay");
  });

  it("tells each listener how the log shut, until it stops listening", () => {
    const heard: string[] = [];
    const off = onTableLogShut((cause) => heard.push(cause));
    noteTableLogShut("control");
    noteTableLogShut("tab");
    off();
    noteTableLogShut("control");
    expect(heard).toEqual(["control", "tab"]);
  });

  it("tells the sheet when the title bar's log line moves or changes width, and only then", () => {
    let heard = 0;
    const off = onTableLogLineChange(() => (heard += 1));
    setTableLogLine({ x: 400, y: 8, width: 600, height: 32 });
    setTableLogLine({ x: 400, y: 8, width: 600, height: 32 });
    expect(heard).toBe(1);
    // A watcher joins: the badge takes room and the line narrows.
    setTableLogLine({ x: 400, y: 8, width: 520, height: 32 });
    expect(tableLogLine()).toEqual({ x: 400, y: 8, width: 520, height: 32 });
    setTableLogLine(null);
    off();
    setTableLogLine({ x: 0, y: 0, width: 10, height: 10 });
    expect(heard).toBe(3);
    setTableLogLine(null);
  });
});

describe("peekLogPress: the log's card names beside a peeking decision (#1516)", () => {
  const at = (intent: string, over: Partial<Parameters<typeof peekLogPress>[0]> = {}) =>
    peekLogPress({ peeking: true, logOpen: true, bannerFocused: false, marked: true, rows: false, intent, ...over });

  it("left and right step the marked name, Enter / A opens it, while no banner control is focused", () => {
    expect(at("left")).toBe("stepCue");
    expect(at("right")).toBe("stepCue");
    expect(at("activate")).toBe("openCue");
  });

  it("on a log a click or a tap opened, the first arrow only marks the newest name; A and Inspect act at once", () => {
    expect(at("left", { marked: false })).toBe("markCue");
    expect(at("right", { marked: false })).toBe("markCue");
    expect(at("activate", { marked: false })).toBe("openCue");
    expect(at("inspect", { marked: false })).toBe("inspectCue");
  });

  it("Inspect / Y opens the marked name wherever the focus is", () => {
    expect(at("inspect")).toBe("inspectCue");
    expect(at("inspect", { bannerFocused: true })).toBe("inspectCue");
  });

  it("with a banner control focused, the arrows and A stay the banner's, so BACK and the seats are reached", () => {
    for (const marked of [true, false]) {
      expect(at("left", { bannerFocused: true, marked })).toBe("sheet");
      expect(at("right", { bannerFocused: true, marked })).toBe("sheet");
      expect(at("activate", { bannerFocused: true, marked })).toBe("sheet");
    }
  });

  it("up and down step the rows of the new tables' log, marking the newest first", () => {
    for (const intent of ["up", "down"]) {
      expect(at(intent, { rows: true })).toBe("stepRow");
      expect(at(intent, { rows: true, marked: false })).toBe("markCue");
      expect(at(intent, { rows: true, bannerFocused: true })).toBe("sheet");
    }
  });

  it("up, down, Tab, B and the rest stay the banner's", () => {
    for (const intent of ["up", "down", "next", "previous", "cancel", "view", "pause"])
      expect(at(intent)).toBe("sheet");
  });

  it("nothing reaches the log while the sheet is up or the log is shut", () => {
    for (const intent of ["left", "right", "activate", "inspect"]) {
      expect(at(intent, { peeking: false })).toBe("sheet");
      expect(at(intent, { logOpen: false })).toBe("sheet");
    }
  });
});

describe("bannerStepBackToLog: a step off the peek banner's edge (#1516)", () => {
  const at = (over: Partial<Parameters<typeof bannerStepBackToLog>[0]> = {}) =>
    bannerStepBackToLog({ intent: "left", stayed: true, logBeside: true, nameInView: true, ...over });

  it("a sideways step that finds no control goes back to the log's names", () => {
    expect(at()).toBe(true);
    expect(at({ intent: "right" })).toBe(true);
  });

  it("not a step that moved along the banner", () => {
    expect(at({ stayed: false })).toBe(false);
  });

  it("not Up or Down: a one-row banner never leaves by them", () => {
    expect(at({ intent: "up" })).toBe(false);
    expect(at({ intent: "down" })).toBe(false);
  });

  it("not while no name is in view, nor with the log shut", () => {
    expect(at({ nameInView: false })).toBe(false);
    expect(at({ logBeside: false })).toBe(false);
  });
});
