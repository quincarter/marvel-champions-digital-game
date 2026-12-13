import { describe, expect, it } from "vitest";
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";
import {
  DEFEND_DAMAGE_FLOOR,
  DEFEND_NOTE_LINE,
  DEFEND_PICK_BESIDE,
  OPTION_PAD,
  defendNoteLinesOf,
  defendSheetNoteLines,
  shrunkDamageSize,
  villainDefendLayout,
  villainDefendOptionParts,
  type DefendDockKind,
} from "./villain-defend-layout.js";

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
  a.x < b.x + b.width - 0.5 &&
  b.x < a.x + a.width - 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  b.y < a.y + a.height - 0.5;

interface Case {
  readonly name: string;
  readonly kind: DefendDockKind;
  readonly panel: Rect;
  readonly footer?: Rect;
}

/** The wide rail at three viewports: 600 (a small laptop), 760 (1440 wide at the design's width) and 1100 (the cap). */
const CASES: readonly Case[] = [
  { name: "rail 600", kind: "rail", panel: { x: 680, y: 64, width: 600, height: 736 } },
  { name: "rail 760", kind: "rail", panel: { x: 680, y: 64, width: 760, height: 836 } },
  { name: "rail 1100", kind: "rail", panel: { x: 1460, y: 64, width: 1100, height: 1376 } },
  { name: "band tall 1024x768", kind: "band", panel: { x: 8, y: 64, width: 1008, height: 470 } },
  {
    name: "tab 768x1024",
    kind: "tab",
    panel: { x: 0, y: 150, width: 768, height: 560 },
    footer: { x: 0, y: 940, width: 768, height: 76 },
  },
  {
    name: "tab phone 390x844",
    kind: "tab",
    panel: { x: 0, y: 110, width: 390, height: 520 },
    footer: { x: 0, y: 770, width: 390, height: 66 },
  },
];

describe("shrunkDamageSize (#1251)", () => {
  it("keeps the size when nothing overflows", () => {
    expect(shrunkDamageSize(34, 40, 0)).toBe(34);
  });
  it("scales the size down by the height wanted back", () => {
    expect(shrunkDamageSize(34, 40, 10)).toBe(25);
  });
  it("stops at the floor", () => {
    expect(shrunkDamageSize(34, 40, 39)).toBe(DEFEND_DAMAGE_FLOOR);
  });
  it("never grows a headline already fitted below the floor", () => {
    expect(shrunkDamageSize(15, 18, 6)).toBe(15);
  });
});

describe("villainDefendLayout", () => {
  describe.each(CASES)("$name", ({ kind, panel, footer }) => {
    for (const count of [2, 3, 4]) {
      it(`keeps every part inside the panel with ${count} options, nothing overlapping`, () => {
        const layout = villainDefendLayout({ panel, kind, optionCount: count, footer: footer ?? null });
        expect(layout.options).toHaveLength(count);
        // Past what a layout holds the scene hands the choice to the sheet; every shape holds two and three.
        if (count <= 3) expect(layout.fits).toBe(true);
        if (!layout.fits) return;
        for (const option of layout.options) expect(inside(option, panel)).toBe(true);
        for (const rect of [layout.eyebrow, layout.title, layout.expand, layout.matchup, layout.optionsLabel]) {
          expect(inside(rect, panel)).toBe(true);
        }
        if (layout.confirmInFooter) expect(inside(layout.confirm, footer!)).toBe(true);
        else expect(inside(layout.confirm, panel)).toBe(true);
        expect(inside(layout.stack, panel)).toBe(true);

        const parts: Rect[] = [
          layout.eyebrow,
          layout.title,
          layout.expand,
          layout.matchup,
          layout.optionsLabel,
          ...layout.options,
          layout.stack,
          ...(layout.confirmInFooter ? [] : [layout.confirm]),
        ];
        parts.forEach((a, i) =>
          parts.slice(i + 1).forEach((b, j) => {
            // The eyebrow and the title share the header column on purpose; they are stacked, not overlapping.
            expect(overlaps(a, b), `part ${i} vs part ${i + 1 + j}`).toBe(false);
          }),
        );
      });
    }

    it("has hit targets of at least 44 for EXPAND, CONFIRM and every option", () => {
      const layout = villainDefendLayout({ panel, kind, optionCount: 3, footer: footer ?? null });
      expect(layout.expand.height).toBeGreaterThanOrEqual(hit.target);
      expect(layout.expand.width).toBeGreaterThanOrEqual(hit.target);
      expect(layout.confirm.height).toBeGreaterThanOrEqual(hit.target);
      for (const option of layout.options) {
        expect(option.height).toBeGreaterThanOrEqual(hit.target);
        expect(option.width).toBeGreaterThanOrEqual(hit.target);
      }
    });

    it("gives the options' picture and text non-overlapping rects inside the cell", () => {
      const layout = villainDefendLayout({ panel, kind, optionCount: 3, footer: footer ?? null });
      for (const slot of layout.options) {
        const parts = villainDefendOptionParts(slot, layout.orientation);
        expect(inside(parts.text, slot)).toBe(true);
        expect(parts.text.height).toBeGreaterThan(60);
        if (parts.picture) {
          expect(inside(parts.picture, slot)).toBe(true);
          expect(overlaps(parts.picture, parts.text)).toBe(false);
        }
      }
    });
  });

  describe("a tall card keeps the pick glyph's room beside its picture (#1449 review)", () => {
    it.each([0, 1, 2])(
      "four options on a desktop's rail, %i note lines: the title's line is the name's alone",
      (noteLines) => {
        const panel = { x: 680, y: 42, width: 760, height: 858 };
        const layout = villainDefendLayout({ panel, kind: "rail", optionCount: 4, noteLines });
        expect(layout.orientation).toBe("top");
        for (const slot of layout.options) {
          const picture = villainDefendOptionParts(slot, layout.orientation, layout.noteLines).picture!;
          expect(slot.x + slot.width - OPTION_PAD - (picture.x + picture.width)).toBeGreaterThanOrEqual(
            DEFEND_PICK_BESIDE,
          );
        }
      },
    );
  });

  describe("note lines count the short keyword line (#1449 review N2)", () => {
    const base = { tag: null, reminders: [] as unknown[] };
    test("an option with only Tough / Overkill / Retaliate needs one line", () => {
      expect(defendNoteLinesOf([{ ...base, consequencesShort: "Tough · Retaliate 1" }])).toBe(1);
    });
    test("tag and keywords on one card need two; the most-noted option decides", () => {
      expect(
        defendNoteLinesOf([
          { ...base, tag: "Backflip in hand", consequencesShort: "Overkill 2" },
          { ...base, reminders: [1], consequencesShort: "" },
        ]),
      ).toBe(2);
    });
    test("the full sheet's card takes a line for its defeat threshold, alone or with Overkill", () => {
      const plain = { ...base, defeatAt: null, consequencesShort: "" };
      expect(defendSheetNoteLines(plain)).toBe(0);
      expect(defendSheetNoteLines({ ...plain, defeatAt: 3 })).toBe(1);
      expect(defendSheetNoteLines({ ...plain, defeatAt: 3, consequencesShort: "Overkill 2" })).toBe(2);
    });
    test("no keywords: unchanged", () => {
      expect(defendNoteLinesOf([{ ...base, tag: "x" }, base])).toBe(1);
      expect(defendNoteLinesOf([base])).toBe(0);
    });
  });

  describe("note lines (#1424): the tag and the windows line always have room", () => {
    const tab = {
      panel: { x: 0, y: 64, width: 366, height: 420 },
      footer: { x: 0, y: 770, width: 390, height: 66 },
    };
    const textOf = (layout: ReturnType<typeof villainDefendLayout>, index = 0): Rect =>
      villainDefendOptionParts(layout.options[index]!, layout.orientation, layout.noteLines).text;

    it("a picture-over-text card gives the text two more lines: its text area is the plain one plus 2 x DEFEND_NOTE_LINE", () => {
      const panel = { x: 680, y: 64, width: 600, height: 540 };
      for (const count of [2, 3]) {
        const plain = villainDefendLayout({ panel, kind: "rail", optionCount: count });
        const noted = villainDefendLayout({ panel, kind: "rail", optionCount: count, noteLines: 2 });
        expect(plain.orientation).toBe("top");
        expect(noted.orientation).toBe("top");
        expect(noted.noteLines).toBe(2);
        expect(textOf(noted).height).toBe(textOf(plain).height + 2 * DEFEND_NOTE_LINE);
      }
    });

    it("the parts reserve the lines out of the picture, not out of the text", () => {
      const slot = { x: 0, y: 0, width: 300, height: 250 };
      const plain = villainDefendOptionParts(slot, "top", 0);
      const noted = villainDefendOptionParts(slot, "top", 2);
      expect(noted.picture!.height).toBe(plain.picture!.height - 2 * DEFEND_NOTE_LINE);
      expect(noted.text.height).toBe(plain.text.height + 2 * DEFEND_NOTE_LINE);
    });

    it("a dense card (the phone's) holds its three lines plus the two note lines", () => {
      const layout = villainDefendLayout({ ...tab, kind: "tab", optionCount: 3, noteLines: 2 });
      expect(layout.fits).toBe(true);
      expect(layout.dense).toBe(true);
      // Title and damage, what it exhausts, the HP line: 44px; each note line is DEFEND_NOTE_LINE more.
      for (const index of [0, 1, 2])
        expect(textOf(layout, index).height).toBeGreaterThanOrEqual(44 + 2 * DEFEND_NOTE_LINE);
    });

    it("a left-orientation card grows by the lines reserved (a short rail)", () => {
      const panel = { x: 680, y: 64, width: 600, height: 400 };
      const plain = villainDefendLayout({ panel, kind: "rail", optionCount: 2 });
      const noted = villainDefendLayout({ panel, kind: "rail", optionCount: 2, noteLines: 2 });
      expect(noted.fits).toBe(true);
      expect(textOf(noted).height).toBeGreaterThanOrEqual(44 + 2 * DEFEND_NOTE_LINE);
      expect(textOf(noted).height).toBeGreaterThan(textOf(plain).height);
    });

    it("spare room under the cards goes to them, so the notes have lines on a roomy rail", () => {
      const panel = { x: 1460, y: 64, width: 1100, height: 1376 };
      const plain = villainDefendLayout({ panel, kind: "rail", optionCount: 2 });
      const layout = villainDefendLayout({ panel, kind: "rail", optionCount: 2, noteLines: 2 });
      // A heading, the tag and three windows lines (about 14px each) under the figures: the text area is tall enough.
      expect(textOf(layout).height).toBeGreaterThanOrEqual(150);
      // The cards took more than their preferred 262 (plus the notes' two lines): spare room the matchup had no use for.
      expect(layout.options[0]!.height).toBeGreaterThan(262 + 2 * DEFEND_NOTE_LINE);
      expect(layout.options[0]!.height).toBeGreaterThan(plain.options[0]!.height - 1);
    });

    it("counts the most any one option carries", () => {
      expect(defendNoteLinesOf([])).toBe(0);
      expect(
        defendNoteLinesOf([
          { tag: "Backflip in hand", reminders: [] },
          { tag: null, reminders: ["a"] },
        ]),
      ).toBe(1);
      expect(defendNoteLinesOf([{ tag: "x", reminders: ["a"] }])).toBe(2);
    });
  });

  it("reflows three options across a wide rail and into rows on a narrow one", () => {
    const wide = villainDefendLayout({ panel: { x: 0, y: 0, width: 1100, height: 900 }, kind: "rail", optionCount: 3 });
    expect(new Set(wide.options.map((o) => o.y)).size).toBe(1);
    expect(wide.orientation).toBe("top");
    const phone = villainDefendLayout({ panel: { x: 0, y: 0, width: 366, height: 700 }, kind: "tab", optionCount: 3 });
    expect(new Set(phone.options.map((o) => o.x)).size).toBe(1);
    expect(phone.orientation).toBe("left");
  });

  it("docks a defend with four or five defenders on a phone, in the dense shape, instead of handing it to the sheet", () => {
    const phone = CASES.find((c) => c.name === "tab phone 390x844")!;
    for (const count of [4, 5]) {
      const layout = villainDefendLayout({
        panel: phone.panel,
        kind: "tab",
        optionCount: count,
        footer: phone.footer ?? null,
      });
      expect(layout.fits).toBe(true);
      expect(layout.dense).toBe(true);
      expect(layout.options).toHaveLength(count);
      for (const option of layout.options) expect(inside(option, phone.panel)).toBe(true);
      for (let i = 1; i < count; i++) {
        const prev = layout.options[i - 1]!;
        expect(layout.options[i]!.y).toBeGreaterThanOrEqual(prev.y + prev.height);
      }
    }
  });

  it("keeps the ordinary shapes undense when they fit", () => {
    const rail = villainDefendLayout({ panel: { x: 0, y: 0, width: 760, height: 836 }, kind: "rail", optionCount: 3 });
    expect(rail.dense).toBe(false);
  });

  it("draws the picture beside the text on the band and over it on the rail", () => {
    const band = villainDefendLayout({ panel: { x: 0, y: 0, width: 1008, height: 470 }, kind: "band", optionCount: 3 });
    expect(band.orientation).toBe("left");
    const parts = villainDefendOptionParts(band.options[0]!, band.orientation);
    expect(parts.picture!.x + parts.picture!.width).toBeLessThanOrEqual(parts.text.x);
    const rail = villainDefendLayout({ panel: { x: 0, y: 0, width: 760, height: 836 }, kind: "rail", optionCount: 3 });
    const railParts = villainDefendOptionParts(rail.options[0]!, rail.orientation);
    expect(railParts.picture!.y + railParts.picture!.height).toBeLessThanOrEqual(railParts.text.y);
  });
});

describe("villainDefendLayout: HIDE or PEEK AT TABLE (#231)", () => {
  for (const c of CASES) {
    it(`${c.name}: the tuck control is full size and clear of EXPAND, CONFIRM and the title`, () => {
      const layout = villainDefendLayout({ panel: c.panel, kind: c.kind, optionCount: 2, footer: c.footer ?? null });
      expect(layout.tuck.height).toBeGreaterThanOrEqual(hit.target);
      for (const other of [layout.expand, layout.confirm, layout.title, layout.eyebrow])
        expect(overlaps(layout.tuck, other)).toBe(false);
      if (layout.confirmInFooter && c.footer)
        expect(inside(layout.tuck, c.footer), "beside CONFIRM at the thumb").toBe(true);
      else expect(inside(layout.tuck, c.panel)).toBe(true);
    });
  }
});

describe("the card that made the attack (#1342)", () => {
  for (const c of CASES) {
    it(`${c.name}: a source strip under the header, clear of everything else, when the attack has one`, () => {
      const layout = villainDefendLayout({
        panel: c.panel,
        kind: c.kind,
        optionCount: 2,
        footer: c.footer ?? null,
        source: true,
      });
      expect(layout.fits).toBe(true);
      const source = layout.source;
      expect(source).not.toBeNull();
      expect(inside(source!, c.panel)).toBe(true);
      expect(source!.y).toBeGreaterThanOrEqual(layout.title.y + layout.title.height);
      for (const rect of [layout.matchup, layout.optionsLabel, layout.stack, ...layout.options]) {
        expect(overlaps(source!, rect)).toBe(false);
      }
      if (!layout.confirmInFooter) expect(overlaps(source!, layout.confirm)).toBe(false);
    });

    it(`${c.name}: no strip for an ordinary activation`, () => {
      expect(
        villainDefendLayout({ panel: c.panel, kind: c.kind, optionCount: 2, footer: c.footer ?? null }).source,
      ).toBeNull();
    });
  }

  it("an iPhone SE keeps the card's strip and lets the matchup go", () => {
    const layout = villainDefendLayout({
      panel: { x: 0, y: 64, width: 375, height: 376 },
      kind: "tab",
      optionCount: 2,
      footer: { x: 0, y: 590, width: 375, height: 66 },
      source: true,
    });
    expect(layout.fits).toBe(true);
    expect(layout.source).not.toBeNull();
    expect(layout.matchup.height).toBe(0);
  });
});
