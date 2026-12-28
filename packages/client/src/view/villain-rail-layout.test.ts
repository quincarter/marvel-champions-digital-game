import { describe, expect, it } from "vitest";
import { hit } from "../tokens.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { TURN_ROW_HEIGHT, type Rect } from "./layout.js";
import { bandGrowsTall, villainDockRects } from "./villain-dock.js";
import {
  villainBandLayout,
  villainRailLayout,
  villainTabLayout,
  type VillainRailInput,
  dockHoldsInterrupt,
  PICK_MIN_WIDTH,
} from "./villain-rail-layout.js";

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.width > 0 &&
  a.height > 0 &&
  b.width > 0 &&
  b.height > 0 &&
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/** A 1440×900 desktop: the rail is 475 wide under a 64px chrome band. */
const SHORT: Rect = { x: 965, y: 64, width: 475, height: 836 };
/** A 1920×1200 desktop. */
const TALL: Rect = { x: 1320, y: 64, width: 600, height: 1136 };

const layoutOf = (panel: Rect, input: Partial<VillainRailInput> = {}) =>
  villainRailLayout({ panel, revealing: false, interruptOptions: 0, ...input });

describe("villainRailLayout", () => {
  it.each([
    ["short, nothing open", SHORT, {}],
    ["short, interrupt", SHORT, { interruptOptions: 1 }],
    ["short, revealing with interrupt", SHORT, { revealing: true, interruptOptions: 1 }],
    ["short, three options", SHORT, { interruptOptions: 3 }],
    ["tall, revealing", TALL, { revealing: true }],
    ["tall, interrupt", TALL, { interruptOptions: 1 }],
  ] as const)("keeps every region inside the panel and apart (%s)", (_name, panel, input) => {
    const layout = layoutOf(panel, input);
    const regions: Rect[] = [
      layout.title,
      layout.skip,
      layout.hide,
      layout.subtitle,
      ...layout.steps,
      ...(layout.encounterLabel ? [layout.encounterLabel] : []),
      ...(layout.encounterStrip ? [layout.encounterStrip] : []),
      layout.body,
      ...(layout.interrupt ? [layout.interrupt.frame] : []),
      layout.log,
      layout.footer,
    ];
    for (const region of regions) expect(inside(region, panel)).toBe(true);
    const stacked = [layout.body, layout.interrupt?.frame, layout.log, layout.footer].filter(
      (r): r is Rect => r !== undefined,
    );
    for (let i = 0; i < stacked.length; i++) {
      for (let j = i + 1; j < stacked.length; j++) expect(overlaps(stacked[i]!, stacked[j]!)).toBe(false);
    }
    expect(overlaps(layout.skip, layout.hide)).toBe(false);
    expect(overlaps(layout.title, layout.skip)).toBe(false);
  });

  it("gives a held boost card the revealed card's room on the rail (#1342)", () => {
    const held = layoutOf(TALL, { cardBody: true });
    expect(held.body.height).toBe(layoutOf(TALL, { revealing: true }).body.height);
    expect(held.bodyArt.height).toBe(held.body.height);
  });

  it("lists the steps vertically on a tall rail (D1) and as chips while revealing (D2)", () => {
    expect(layoutOf(TALL, { interruptOptions: 1 }).stepMode).toBe("list");
    expect(layoutOf(TALL, { revealing: true }).stepMode).toBe("chips");
    expect(layoutOf(TALL, { revealing: true }).encounterStrip).not.toBeNull();
    expect(layoutOf(TALL).encounterStrip).toBeNull();
  });

  it("falls back to chips when the list would squeeze the body on a 900px desktop with an interrupt open", () => {
    const layout = layoutOf(SHORT, { interruptOptions: 1 });
    expect(layout.stepMode).toBe("chips");
    expect(layout.body.height).toBeGreaterThanOrEqual(150);
  });

  it("keeps the revealed card readable on a 900px desktop even with an interrupt open (#128)", () => {
    const layout = layoutOf(SHORT, { revealing: true, interruptOptions: 1 });
    expect(layout.bodyArt.width).toBeGreaterThanOrEqual(160);
    expect(layout.bodyArt.height).toBeLessThanOrEqual(layout.body.height + 0.5);
    expect(layout.bodyText.width).toBeGreaterThanOrEqual(200);
  });

  it("gives the interrupt buttons a primary hit target and keeps the card inside the window", () => {
    for (const panel of [SHORT, TALL]) {
      const interrupt = layoutOf(panel, { interruptOptions: 2 }).interrupt!;
      expect(interrupt.use.height).toBeGreaterThanOrEqual(hit.primary);
      expect(interrupt.resolve.height).toBeGreaterThanOrEqual(hit.primary);
      expect(overlaps(interrupt.use, interrupt.resolve)).toBe(false);
      expect(inside(interrupt.card, interrupt.frame)).toBe(true);
      expect(interrupt.extraRows).toHaveLength(1);
      expect(overlaps(interrupt.extraRows[0]!, interrupt.use)).toBe(false);
    }
  });

  it("drops the log rather than squeezing it under its floor", () => {
    const layout = layoutOf(SHORT, { revealing: true, interruptOptions: 1 });
    expect(layout.log.height === 0 || layout.log.height >= 60).toBe(true);
    expect(layoutOf(TALL).log.height).toBeGreaterThanOrEqual(60);
  });
});

/** A 1024×768 tablet in landscape: the band runs from under the chrome to the hero row. */
const BAND: Rect = { x: 8, y: 44, width: 1008, height: 256 };

describe("villainBandLayout", () => {
  it("takes a second row of controls only along the foot of a narrow screen", () => {
    const steps = (y: number, height: number) => {
      const { title, steps: chips } = villainBandLayout({
        panel: { x: 0, y, width: 800, height },
        revealing: false,
        interruptOptions: 1,
      });
      return chips[0]!.y >= title.y + title.height;
    };
    // The low band over a small landscape table needs that height for the question.
    expect(steps(44, 196)).toBe(false);
    // An online Epic game's turn, prompt and pod rows push it down.
    expect(steps(214, 108)).toBe(false);
    expect(steps(563, 461)).toBe(true);
  });

  it.each([
    ["nothing open", {}],
    ["interrupt", { interruptOptions: 1 }],
    ["revealing with interrupt", { revealing: true, interruptOptions: 1 }],
    ["two options", { interruptOptions: 2 }],
  ] as const)("fits the foot of an upright tablet, its step names readable (%s)", (_name, input) => {
    const panel: Rect = { x: 0, y: 717, width: 768, height: 307 };
    const layout = villainBandLayout({ panel, revealing: false, interruptOptions: 0, ...input });
    for (const step of layout.steps) expect(step.width).toBeGreaterThanOrEqual(90);
    const parts = [
      layout.title,
      layout.logButton,
      layout.skip,
      layout.hide,
      ...layout.steps,
      layout.toggle,
      layout.body,
      ...(layout.interrupt ? [layout.interrupt.frame] : []),
      ...(layout.encounterStrip ? [layout.encounterStrip] : []),
    ];
    for (const [index, part] of parts.entries()) {
      expect(inside(part, panel)).toBe(true);
      for (const other of parts.slice(index + 1)) expect(overlaps(part, other)).toBe(false);
    }
  });

  it.each([
    ["nothing open", {}],
    ["interrupt", { interruptOptions: 1 }],
    ["revealing with interrupt", { revealing: true, interruptOptions: 1 }],
    ["two options", { interruptOptions: 2 }],
  ] as const)("keeps the header, columns and controls inside the band and apart (%s)", (_name, input) => {
    const layout = villainBandLayout({ panel: BAND, revealing: false, interruptOptions: 0, ...input });
    expect(layout.kind).toBe("band");
    expect(layout.stepMode).toBe("chips");
    const regions = [layout.title, layout.skip, layout.hide, ...layout.steps, layout.body, layout.toggle, layout.log];
    for (const region of regions) expect(inside(region, BAND)).toBe(true);
    for (const [a, b] of [
      [layout.title, layout.steps[0]!],
      [layout.steps[4]!, layout.skip],
      [layout.skip, layout.hide],
      [layout.body, layout.log],
      [layout.log, layout.toggle],
    ] as const) {
      expect(overlaps(a, b)).toBe(false);
    }
    if (layout.interrupt) {
      const w = layout.interrupt;
      expect(inside(w.frame, BAND)).toBe(true);
      expect(overlaps(w.frame, layout.body)).toBe(false);
      expect(overlaps(w.frame, layout.log)).toBe(false);
      expect(w.use.height).toBeGreaterThanOrEqual(hit.primary);
      expect(inside(w.card, w.frame)).toBe(true);
      expect(overlaps(w.card, w.use)).toBe(false);
      expect(overlaps(w.text, w.use)).toBe(false);
      for (const row of w.extraRows) expect(overlaps(row, w.use)).toBe(false);
    }
  });

  it("puts the encounter cards in the right column while revealing and keeps the revealed card readable", () => {
    const layout = villainBandLayout({ panel: BAND, revealing: true, interruptOptions: 1 });
    expect(layout.encounterStrip).not.toBeNull();
    expect(overlaps(layout.encounterStrip!, layout.body)).toBe(false);
    expect(overlaps(layout.encounterStrip!, layout.interrupt!.frame)).toBe(false);
    expect(overlaps(layout.encounterStrip!, layout.toggle)).toBe(false);
    expect(layout.log.height).toBe(0);
    expect(layout.bodyArt.height).toBeGreaterThanOrEqual(150);
  });
});

/** A 390×844 phone: the panel runs from the chrome to the hand; the action bar is the footer. */
const PHONE = { panel: { x: 0, y: 40, width: 390, height: 540 }, footer: { x: 0, y: 748, width: 390, height: 96 } };
/** A 768×1024 tablet in portrait. */
const PORTRAIT = { panel: { x: 0, y: 44, width: 768, height: 676 }, footer: { x: 0, y: 930, width: 768, height: 94 } };

describe("villainTabLayout", () => {
  it.each([
    ["phone", PHONE, {}],
    ["phone, interrupt", PHONE, { interruptOptions: 1 }],
    ["phone, revealing with interrupt", PHONE, { revealing: true, interruptOptions: 1 }],
    ["phone, two options", PHONE, { interruptOptions: 2 }],
    ["portrait, revealing", PORTRAIT, { revealing: true }],
  ] as const)("keeps the panel's regions inside it and the answer in the action bar's place (%s)", (_n, at, input) => {
    const layout = villainTabLayout({ ...at, revealing: false, interruptOptions: 0, ...input });
    expect(layout.kind).toBe("tab");
    expect(layout.toggle.width).toBe(0);
    for (const region of [layout.title, layout.skip, layout.hide, ...layout.steps, layout.body, layout.log]) {
      expect(inside(region, at.panel)).toBe(true);
    }
    expect(overlaps(layout.hide, layout.skip)).toBe(false);
    expect(overlaps(layout.title, layout.hide)).toBe(false);
    expect(layout.hide.height).toBeGreaterThanOrEqual(hit.target);
    if (layout.interrupt) {
      const w = layout.interrupt;
      expect(inside(w.frame, at.panel)).toBe(true);
      expect(overlaps(w.frame, layout.body)).toBe(false);
      expect(inside(w.use, at.footer)).toBe(true);
      expect(inside(w.resolve, at.footer)).toBe(true);
      expect(overlaps(w.use, w.resolve)).toBe(false);
      expect(inside(w.card, w.frame)).toBe(true);
      for (const row of w.extraRows) expect(inside(row, w.frame)).toBe(true);
    }
  });

  it("grows happening now on a phone out of the log's room, so a wrapped headline, the breakdown and a boost card fit (#285)", () => {
    const layout = villainTabLayout({ ...PHONE, revealing: false, interruptOptions: 0 });
    expect(layout.bodyText.height).toBeGreaterThanOrEqual(220);
    expect(layout.log.height).toBeGreaterThanOrEqual(60);
    // With the interrupt window open the log has less to give, and the body never takes the window's place.
    const open = villainTabLayout({ ...PHONE, revealing: false, interruptOptions: 1 });
    expect(open.body.height).toBeGreaterThanOrEqual(180);
    expect(overlaps(open.body, open.interrupt!.frame)).toBe(false);
  });

  it("gives the revealed card most of the body on a phone (#128)", () => {
    const layout = villainTabLayout({ ...PHONE, revealing: true, interruptOptions: 0 });
    expect(layout.bodyArt.width).toBeGreaterThanOrEqual(150);
  });

  it("sizes a held boost card like a revealed one, without the encounter strip (#1342)", () => {
    const held = villainTabLayout({ ...PHONE, revealing: false, cardBody: true, interruptOptions: 0 });
    const revealed = villainTabLayout({ ...PHONE, revealing: true, interruptOptions: 0 });
    expect(held.body.height).toBe(revealed.body.height);
    expect(held.bodyArt.width).toBeGreaterThanOrEqual(150);
  });
});

describe("card size (the global Card size setting)", () => {
  const scales = [1, 1.25, 1.5] as const;
  it.each(scales)("keeps every docked shape whole at %s×: inside the panel, body and interrupt apart", (cardScale) => {
    const shapes = [
      villainRailLayout({ panel: SHORT, revealing: true, interruptOptions: 1, cardScale }),
      villainRailLayout({ panel: TALL, revealing: false, interruptOptions: 2, cardScale }),
      villainBandLayout({ panel: BAND, revealing: true, interruptOptions: 1, cardScale }),
      villainTabLayout({ ...PHONE, revealing: true, interruptOptions: 1, cardScale }),
      villainTabLayout({ ...PORTRAIT, revealing: false, interruptOptions: 1, cardScale }),
    ];
    for (const layout of shapes) {
      expect(inside(layout.body, layout.panel)).toBe(true);
      expect(inside(layout.bodyArt, layout.body)).toBe(true);
      expect(layout.bodyText.width).toBeGreaterThan(0);
      if (layout.interrupt) {
        expect(inside(layout.interrupt.frame, layout.panel)).toBe(true);
        expect(inside(layout.interrupt.card, layout.interrupt.frame)).toBe(true);
        expect(overlaps(layout.interrupt.frame, layout.body)).toBe(false);
        expect(layout.interrupt.text.width).toBeGreaterThan(0);
        if (layout.kind === "rail") {
          expect(layout.interrupt.frame.y + layout.interrupt.frame.height).toBeLessThanOrEqual(layout.footer.y + 0.5);
        }
      }
      if (layout.log.height > 0) expect(inside(layout.log, layout.panel)).toBe(true);
    }
  });

  it("draws the revealed card and the enemy larger where the panel has room", () => {
    const at = (cardScale: number) =>
      villainRailLayout({ panel: TALL, revealing: true, interruptOptions: 0, cardScale });
    expect(at(1.5).bodyArt.width).toBeGreaterThan(at(1).bodyArt.width);
    const happening = (cardScale: number) =>
      villainRailLayout({ panel: TALL, revealing: false, interruptOptions: 0, cardScale });
    expect(happening(1.5).bodyArt.width).toBeGreaterThan(happening(1).bodyArt.width);
  });
});

describe("the hit points line under the interrupt's card (#394)", () => {
  it.each([
    [
      "rail, short",
      () => villainRailLayout({ panel: SHORT, revealing: false, interruptOptions: 1, interruptHpLine: true }),
    ],
    [
      "rail, tall",
      () => villainRailLayout({ panel: TALL, revealing: false, interruptOptions: 2, interruptHpLine: true }),
    ],
    ["band", () => villainBandLayout({ panel: BAND, revealing: false, interruptOptions: 1, interruptHpLine: true })],
    ["phone", () => villainTabLayout({ ...PHONE, revealing: false, interruptOptions: 1, interruptHpLine: true })],
    ["portrait", () => villainTabLayout({ ...PORTRAIT, revealing: false, interruptOptions: 2, interruptHpLine: true })],
  ] as const)("sits inside the window, clear of its card, text, other options and buttons (%s)", (_name, make) => {
    const w = make().interrupt!;
    const line = w.hpLine!;
    expect(line).not.toBeNull();
    expect(inside(line, w.frame)).toBe(true);
    for (const other of [w.card, w.text, w.use, w.resolve, ...w.extraRows]) expect(overlaps(line, other)).toBe(false);
  });

  it("takes no room without one", () => {
    expect(villainTabLayout({ ...PHONE, revealing: false, interruptOptions: 1 }).interrupt!.hpLine).toBeNull();
    expect(layoutOf(SHORT, { interruptOptions: 1 }).interrupt!.hpLine).toBeNull();
  });

  it("folds the steps into chips on a short rail so the window keeps its full height", () => {
    expect(layoutOf(SHORT, { interruptOptions: 1, interruptHpLine: true }).stepMode).toBe("chips");
  });
});

describe("the lines and options of the interrupt window (#1655)", () => {
  /** 1280x720, 1280x650 and 1280x540 desktops. */
  const LAPTOP: Rect = { x: 858, y: 64, width: 422, height: 656 };
  const LOW: Rect = { ...LAPTOP, height: 586 };
  const LOWEST: Rect = { ...LAPTOP, height: 476 };
  /** 375x667 and 360x640. */
  const SMALL = { panel: { x: 0, y: 64, width: 375, height: 373 }, footer: { x: 0, y: 570, width: 375, height: 97 } };
  const LEAST = { panel: { x: 0, y: 64, width: 360, height: 346 }, footer: { x: 0, y: 543, width: 360, height: 97 } };
  const bandAt = (width: number, height: number, input: VillainRailInput, chromeExtra = 0): Rect => {
    const { interruptOptions, interruptWarning = false } = input;
    const tall = bandGrowsTall({ dockedDecision: false, interruptOptions, interruptWarning });
    const board = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1, villainBand: { tall }, chromeExtra });
    return villainDockRects("band", board, 0).panel!;
  };
  const make = {
    laptop: (input: VillainRailInput) => villainRailLayout({ ...input, panel: LAPTOP }),
    low: (input: VillainRailInput) => villainRailLayout({ ...input, panel: LOW }),
    lowest: (input: VillainRailInput) => villainRailLayout({ ...input, panel: LOWEST }),
    // 1280x540 in an online room.
    lowestRoom: (input: VillainRailInput) =>
      villainRailLayout({
        ...input,
        panel: { ...LOWEST, y: LOWEST.y + TURN_ROW_HEIGHT, height: LOWEST.height - TURN_ROW_HEIGHT },
      }),
    tall: (input: VillainRailInput) => villainRailLayout({ ...input, panel: TALL }),
    // Several options at once make the band grow tall (`villain-phase.ts`).
    band: (input: VillainRailInput) => villainBandLayout({ ...input, panel: bandAt(1024, 768, input) }),
    wideBand: (input: VillainRailInput) => villainBandLayout({ ...input, panel: bandAt(1180, 820, input) }),
    // A tablet's browser with its toolbars.
    lowBand: (input: VillainRailInput) => villainBandLayout({ ...input, panel: bandAt(1024, 600, input) }),
    // The same in an online room, whose turn row takes its height; and Couch mode at 200% on a 1080p TV.
    roomBand: (input: VillainRailInput) =>
      villainBandLayout({ ...input, panel: bandAt(1024, 600, input, TURN_ROW_HEIGHT) }),
    couchBand: (input: VillainRailInput) => villainBandLayout({ ...input, panel: bandAt(960, 540, input) }),
    least: (input: VillainRailInput) => villainTabLayout({ ...input, ...LEAST }),
    small: (input: VillainRailInput) => villainTabLayout({ ...input, ...SMALL }),
    phone: (input: VillainRailInput) => villainTabLayout({ ...input, ...PHONE }),
    portrait: (input: VillainRailInput) => villainTabLayout({ ...input, ...PORTRAIT }),
  };
  const NOTES = { interruptHpLine: true, interruptWarning: true };
  const at = (kind: keyof typeof make, input: Partial<VillainRailInput>) =>
    make[kind]({ panel: LAPTOP, revealing: true, interruptOptions: 1, ...input });

  const cases = (Object.keys(make) as (keyof typeof make)[]).flatMap((kind) =>
    [1, 2, 3, 4].flatMap((interruptOptions) =>
      [true, false].flatMap((revealing) =>
        [NOTES, { interruptHpLine: true }, {}].map((notes) => ({ kind, interruptOptions, revealing, ...notes })),
      ),
    ),
  );

  // One interrupt with nothing to warn of leaves the band short, and a low one has no room for its name.
  // Three with the warning on the lowest rail of all take the full screen (`dockHoldsInterrupt`).
  const drawn = cases
    .filter((c) => !(c.kind === "lowestRoom" && c.interruptOptions > 2 && "interruptWarning" in c))
    .filter(
      (c) =>
        !["lowBand", "roomBand", "couchBand"].includes(c.kind) || c.interruptOptions > 1 || "interruptWarning" in c,
    );

  it.each(drawn)("keep clear of each other and of the footer: %j", ({ kind, ...input }) => {
    const layout = at(kind, input);
    const w = layout.interrupt!;
    const answers = [w.use, w.resolve];
    const several = input.interruptOptions > 1;
    // The first of several options has its button at the foot of the text (`drawInterrupt`).
    const parts = [w.title, w.card, w.text, ...w.extraRows, ...(w.picks ?? []), ...answers];
    if (w.hpLine) parts.push(w.hpLine);
    if (w.warning) parts.push(w.warning);
    expect(w.warning !== null).toBe("interruptWarning" in input);
    parts.forEach((part, i) => {
      expect(part.width >= 0 && part.height >= 0).toBe(true);
      if (layout.kind !== "tab" || !answers.includes(part)) expect(inside(part, w.frame)).toBe(true);
      for (const other of parts.slice(i + 1)) expect(overlaps(part, other)).toBe(false);
    });
    // The window stops above the footer, or above the answers where they take the action bar's place.
    const foot = layout.kind === "tab" ? w.use : layout.kind === "rail" ? layout.footer : null;
    if (foot) expect(w.frame.y + w.frame.height).toBeLessThanOrEqual(foot.y);
    // Wide enough to read which card each button uses, and how many uses it has left.
    for (const pick of w.picks ?? []) expect(pick.width).toBeGreaterThanOrEqual(PICK_MIN_WIDTH);
    // Every option can be picked, and the text holds the name and the first one's button.
    // One alone is the answer button itself.
    expect(w.picks ? w.picks.length || 1 : 1 + w.extraRows.length).toBe(input.interruptOptions);
    if (!w.picks) expect(w.text.height).toBeGreaterThanOrEqual(several ? 66 : 20);
  });

  it("sends a dock too low for it to the full screen: Couch mode at 250%, or at 200% in an online room", () => {
    const holds = (width: number, height: number, extra: number, input: Omit<VillainRailInput, "panel">): boolean =>
      dockHoldsInterrupt("band", { ...input, panel: bandAt(width, height, { ...input, panel: BAND }, extra) });
    const several = { revealing: false, interruptOptions: 2 };
    const warned = { revealing: false, interruptOptions: 1, interruptWarning: true };
    for (const input of [several, warned, { ...several, interruptWarning: true }]) {
      expect(holds(960, 540, 0, input)).toBe(true);
      expect(holds(1024, 600, TURN_ROW_HEIGHT, input)).toBe(true);
    }
    expect(holds(889, 500, 0, { ...several, interruptWarning: true })).toBe(false);
    expect(holds(960, 540, TURN_ROW_HEIGHT, { ...several, interruptWarning: true })).toBe(false);
    const lowest = { ...LOWEST, height: LOWEST.height - TURN_ROW_HEIGHT };
    expect(dockHoldsInterrupt("rail", { ...several, interruptWarning: true, panel: lowest })).toBe(true);
    expect(dockHoldsInterrupt("rail", { ...NOTES, revealing: false, interruptOptions: 3, panel: lowest })).toBe(false);
    // One plain interrupt stays in the band, as before.
    expect(holds(889, 500, 0, { revealing: false, interruptOptions: 1 })).toBe(true);
  });

  it("leaves no sliver of the revealed card over the window on a short rail", () => {
    const { body, interrupt } = at("laptop", NOTES);
    expect(body.height === 0 || body.height >= 60).toBe(true);
    expect(overlaps(body, interrupt!.frame)).toBe(false);
  });

  it("keeps the hit points line beside the warning, and gives it up on a low band with several options", () => {
    // The lowest rail and bands may give it up for one option too.
    for (const kind of ["laptop", "tall", "band", "wideBand", "lowBand", "small", "phone", "portrait"] as const) {
      expect(at(kind, NOTES).interrupt!.hpLine).not.toBeNull();
    }
    expect(at("lowBand", { ...NOTES, interruptOptions: 3 }).interrupt!.hpLine).toBeNull();
  });

  /** Phones on their side that are too narrow for the full screen (`formFactorOf`): the panel stops at the hand. */
  const side = (width: number, height: number) => ({
    panel: { x: 0, y: 64, width, height: height - 230 },
    footer: { x: 0, y: height - 97, width, height: 97 },
  });

  it.each(
    [side(667, 375), side(640, 360), side(740, 360)].flatMap((at) =>
      [1, 2, 3, 4].flatMap((interruptOptions) =>
        [true, false].map((revealing) => ({ ...at, interruptOptions, revealing, ...NOTES })),
      ),
    ),
  )("keeps the warning and the options above the answers on a phone on its side: %j", (input) => {
    const w = villainTabLayout(input).interrupt!;
    expect(w.frame.y + w.frame.height).toBeLessThanOrEqual(w.use.y);
    expect(w.picks).toHaveLength(input.interruptOptions > 1 ? input.interruptOptions : 0);
    // Four at 640x360 have one row for all, whatever gives way.
    const least = input.interruptOptions === 4 && input.panel.width === 640 ? 140 : PICK_MIN_WIDTH;
    for (const pick of w.picks!) expect(pick.width).toBeGreaterThanOrEqual(least);
    const lines = [w.title, w.warning!, ...w.picks!];
    lines.forEach((line, i) => {
      expect(inside(line, w.frame)).toBe(true);
      for (const other of lines.slice(i + 1)) expect(overlaps(line, other)).toBe(false);
    });
  });

  it("gives up the strip of encounter cards there before the step chips, and neither where they fit", () => {
    const warned = { revealing: true, interruptOptions: 1, ...NOTES };
    const sideways = villainTabLayout({ ...side(667, 375), ...warned });
    expect([sideways.encounterStrip, sideways.steps.length]).toEqual([null, 5]);
    expect(villainTabLayout({ ...side(640, 360), ...warned, interruptOptions: 2 }).steps).toHaveLength(0);
    const upright = at("least", { ...NOTES, interruptOptions: 4 });
    expect([upright.encounterStrip !== null, upright.steps.length]).toEqual([true, 5]);
  });
});
