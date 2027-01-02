import { describe, expect, test } from "vitest";
import { rectsOverlap } from "./layout.js";
import {
  compactNotesShareLine,
  compactNotesStackSmall,
  compactRowHeight,
  DEFEND_COMPACT_BELOW,
  DEFEND_MIN_SCALE,
  defendChoiceLayout,
  defendFullCardNeed,
  defendMatchupLayout,
  defendMiddleLayout,
  defendOptionFit,
  defendOptionPicture,
  defendOptionSlots,
  type DefendChoiceLayout,
} from "./defend-choice-layout.js";
import { REFERENCE_VIEWPORTS, type Rect } from "./layout.js";
import { GUIDE_STRIP_HEIGHT } from "./guide-strip-height.js";
import { minType, typeRole } from "../tokens.js";

/** docs/phase4-screen-gaps.md §0: checked at portrait phone, tablet portrait, tablet landscape and desktop. */
const VIEWPORTS = [
  { name: "phone 390×844", ...REFERENCE_VIEWPORTS.phone },
  { name: "tablet portrait 768×1024", ...REFERENCE_VIEWPORTS.tabletPortrait },
  { name: "tablet landscape 1024×768", ...REFERENCE_VIEWPORTS.tabletLandscape },
  { name: "desktop 1440×900", ...REFERENCE_VIEWPORTS.desktop },
];

function sectionRects(layout: DefendChoiceLayout): readonly Rect[] {
  return [layout.header, layout.summary, layout.options, layout.stack, layout.waitingOn, layout.commit];
}

describe("defendChoiceLayout", () => {
  for (const { name, width, height } of VIEWPORTS) {
    describe(name, () => {
      test("no two sections overlap", () => {
        const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
        const rects = sectionRects(layout);
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            expect(rectsOverlap(rects[i]!, rects[j]!), `rect ${i} overlaps rect ${j}`).toBe(false);
          }
        }
      });

      test("every section stays inside the sheet, and the sheet stays inside the viewport", () => {
        const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
        expect(layout.sheet.x).toBeGreaterThanOrEqual(0);
        expect(layout.sheet.y).toBeGreaterThanOrEqual(0);
        expect(layout.sheet.x + layout.sheet.width).toBeLessThanOrEqual(width + 0.001);
        expect(layout.sheet.y + layout.sheet.height).toBeLessThanOrEqual(height + 0.001);
        for (const rect of sectionRects(layout)) {
          expect(rect.x).toBeGreaterThanOrEqual(layout.sheet.x - 0.001);
          expect(rect.y).toBeGreaterThanOrEqual(layout.sheet.y - 0.001);
          expect(rect.x + rect.width).toBeLessThanOrEqual(layout.sheet.x + layout.sheet.width + 0.001);
          expect(rect.y + rect.height).toBeLessThanOrEqual(layout.sheet.y + layout.sheet.height + 0.001);
          expect(rect.width).toBeGreaterThanOrEqual(0);
          expect(rect.height).toBeGreaterThanOrEqual(0);
        }
      });

      test("the board stays legible around the sheet — it never claims the entire viewport (tablet L02's rule)", () => {
        const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
        expect(layout.sheet.width).toBeLessThan(width);
        expect(layout.sheet.height).toBeLessThan(height);
      });

      test("wide layouts (tablet landscape, desktop) put Confirm in the stack's own rail, not the full sheet width", () => {
        const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
        if (layout.formFactor === "desktop" || layout.formFactor === "tabletLandscape") {
          expect(layout.commit.width).toBeCloseTo(layout.stack.width, 0);
          expect(layout.commit.x).toBeCloseTo(layout.stack.x, 0);
        } else {
          expect(layout.commit.width).toBeCloseTo(layout.sheet.width, 0);
        }
      });
    });
  }
});

describe("defendOptionSlots", () => {
  const area: Rect = { x: 10, y: 10, width: 600, height: 300 };

  test("empty for zero options", () => {
    expect(defendOptionSlots({ options: area, formFactor: "desktop", columns: 1 }, 0)).toEqual([]);
    expect(defendOptionSlots({ options: area, formFactor: "phone", columns: 1 }, 0)).toEqual([]);
  });

  for (const { name, width, height } of VIEWPORTS) {
    for (const count of [1, 2, 3, 4, 5, 6]) {
      test(`${name} × ${count} options: no overlap, all inside area`, () => {
        const layout = { ...defendChoiceLayout({ x: 0, y: 0, width, height }, count), options: area };
        const slots = defendOptionSlots(layout, count);
        expect(slots).toHaveLength(count);
        for (const slot of slots) {
          expect(slot.width).toBeGreaterThan(0);
          expect(slot.height).toBeGreaterThan(0);
          expect(slot.x).toBeGreaterThanOrEqual(area.x - 0.001);
          expect(slot.y).toBeGreaterThanOrEqual(area.y - 0.001);
          expect(slot.x + slot.width).toBeLessThanOrEqual(area.x + area.width + 0.001);
          expect(slot.y + slot.height).toBeLessThanOrEqual(area.y + area.height + 0.001);
        }
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            expect(rectsOverlap(slots[i]!, slots[j]!), `slot ${i} overlaps slot ${j}`).toBe(false);
          }
        }
      });
    }
  }

  test("phone stacks rows full-width; desktop/tablet-landscape place cards side by side when they fit", () => {
    const two = (viewport: { readonly width: number; readonly height: number }) =>
      defendOptionSlots({ ...defendChoiceLayout({ x: 0, y: 0, ...viewport }, 2), options: area }, 2);
    const twoPhone = two(REFERENCE_VIEWPORTS.phone);
    expect(twoPhone[0]!.width).toBeCloseTo(area.width, 0);
    expect(twoPhone[1]!.y).toBeGreaterThan(twoPhone[0]!.y);

    const twoDesktop = two(REFERENCE_VIEWPORTS.desktop);
    expect(twoDesktop[0]!.y).toBeCloseTo(twoDesktop[1]!.y, 0);
    expect(twoDesktop[1]!.x).toBeGreaterThan(twoDesktop[0]!.x);
  });
});

/**
 * Guided mode G7c follow-up: a plain, phone-width defend sheet (390×844) used to squeeze its option rows below
 * their own readable minimum whenever there were three or more — content (title, cost/exhaust line, damage
 * headline, HP-after) ran past the row's own bottom and into the next row's panel, which painted over the tail
 * of it (`#drawDefendOption`'s own doc comment). Pre-existing, not introduced by the bottom guide strip — this
 * pins both the plain phone sheet and the guided run's own shorter one (the strip's `GUIDE_STRIP_HEIGHT` carved
 * off the bottom), so a regression in either shows up here without a live Phaser scene.
 */
describe("defend sheet at phone width (390×844): option rows never overlap or shrink below readable height", () => {
  const WIDTH = 390;
  const HEIGHTS: readonly (readonly [string, number])[] = [
    ["without the guide strip", 844],
    ["with the guide strip", 844 - GUIDE_STRIP_HEIGHT],
  ];

  for (const [label, height] of HEIGHTS) {
    describe(label, () => {
      for (const count of [1, 2, 3, 4]) {
        test(`${count} option${count === 1 ? "" : "s"}: rows stay non-overlapping and readably tall`, () => {
          const layout = defendChoiceLayout({ x: 0, y: 0, width: WIDTH, height }, count);
          const slots = defendOptionSlots(layout, count);
          expect(slots).toHaveLength(count);

          for (const slot of slots) {
            // `#drawDefendOption`'s own fixed stack (title + cost line + damage headline + HP-after line) needs
            // about this much before the next row's panel starts painting over it — the same floor
            // `defendChoiceLayout`'s own `OPTION_MIN_HEIGHT_NARROW` reserves. Rows that would be shorter than that
            // go two by two as compact cards, which hold their own (shorter) stack.
            expect(slot.height).toBeGreaterThanOrEqual(layout.columns > 1 ? compactRowHeight(0) : 88);
            expect(slot.y).toBeGreaterThanOrEqual(layout.options.y - 0.001);
            expect(slot.y + slot.height).toBeLessThanOrEqual(layout.options.y + layout.options.height + 0.001);
          }
          for (let i = 0; i < slots.length; i++) {
            for (let j = i + 1; j < slots.length; j++) {
              expect(rectsOverlap(slots[i]!, slots[j]!), `option ${i} overlaps option ${j}`).toBe(false);
            }
          }

          // The options list never overlaps the sections around it either — a taller reserved options block is
          // only useful if the summary/stack it borrowed room from actually gave up that space cleanly.
          const rects = [layout.header, layout.summary, layout.options, layout.stack, layout.waitingOn, layout.commit];
          for (let i = 0; i < rects.length; i++) {
            for (let j = i + 1; j < rects.length; j++) {
              expect(rectsOverlap(rects[i]!, rects[j]!), `section ${i} overlaps section ${j}`).toBe(false);
            }
          }
        });
      }
    });
  }
});

describe("defendMatchupLayout", () => {
  const SIZES: readonly (readonly [number, number])[] = [
    [1440, 900],
    [1180, 820],
    [800, 600],
    [390, 844],
    [820, 1180],
  ];
  for (const [width, height] of SIZES) {
    test(`${width}×${height}: attacker, middle and target read left to right inside the summary, notes clear of all three`, () => {
      const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
      const m = defendMatchupLayout(layout.summary, layout.formFactor);
      const inside = (r: { x: number; y: number; width: number; height: number }): boolean =>
        r.x >= layout.summary.x &&
        r.y >= layout.summary.y &&
        r.x + r.width <= layout.summary.x + layout.summary.width + 0.5 &&
        r.y + r.height <= layout.summary.y + layout.summary.height + 0.5;
      for (const rect of [m.attacker, m.middle, m.target, m.notes])
        expect(inside(rect), JSON.stringify(rect)).toBe(true);
      expect(m.attacker.x + m.attacker.width).toBeLessThanOrEqual(m.middle.x);
      expect(m.middle.x + m.middle.width).toBeLessThanOrEqual(m.target.x);
      const notesBeside = m.notes.x >= m.target.x + m.target.width;
      const notesBelow = m.notes.y >= m.target.y + m.target.height;
      expect(notesBeside || notesBelow).toBe(true);
      expect(m.attacker.height).toBeGreaterThanOrEqual(60);
    });
  }
});

describe("defendMiddleLayout: the arrow never runs through a caption", () => {
  // The middle column is about 60 px tall on a 360 phone, and grows with the summary on every wider screen.
  const SIZES: readonly (readonly [number, number])[] = [
    [360, 740],
    [360, 640],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ];
  for (const [width, height] of SIZES) {
    test(`${width}x${height}: number, arrow and boost caption are stacked without overlap`, () => {
      const layout = defendChoiceLayout({ x: 0, y: 0, width, height });
      const m = defendMatchupLayout(layout.summary, layout.formFactor);
      const col = defendMiddleLayout(m.middle);
      const arrowTop = col.arrowY - col.arrowHalf;
      const arrowBottom = col.arrowY + col.arrowHalf;
      expect(arrowBottom).toBeLessThanOrEqual(col.boostLabelY);
      expect(col.atkY + col.atkSize).toBeLessThanOrEqual(arrowTop + 1);
      if (col.baseLabelY !== null) expect(col.baseLabelY + 12).toBeLessThanOrEqual(col.atkY);
      expect(col.boostLabelY + 12).toBeLessThanOrEqual(m.middle.y + m.middle.height);
      expect(col.atkSize).toBeGreaterThanOrEqual(10);
    });
  }

  test("heights from 56 up to a tall column all stack cleanly", () => {
    for (let height = 56; height <= 160; height += 4) {
      const col = defendMiddleLayout({ x: 0, y: 100, width: 100, height });
      expect(col.arrowY + col.arrowHalf, `h=${height}`).toBeLessThanOrEqual(col.boostLabelY);
      expect(col.atkY + col.atkSize, `h=${height}`).toBeLessThanOrEqual(col.arrowY - col.arrowHalf + 1);
    }
  });

  test("a tall column keeps the layout it always had", () => {
    const col = defendMiddleLayout({ x: 0, y: 0, width: 130, height: 150 });
    expect(col.baseLabelY).toBe(2);
    expect(col.atkY).toBe(15);
    expect(col.arrowHalf).toBe(10);
    expect(col.arrowY).toBe(15 + col.atkSize + 16);
  });
});

describe("defendOptionPicture", () => {
  test("a card wide enough holds a scan at card proportions, inside itself", () => {
    const pic = defendOptionPicture({ x: 10, y: 20, width: 300, height: 190 })!;
    expect(pic.width / pic.height).toBeCloseTo(63 / 88, 1);
    expect(pic.y + pic.height).toBeLessThanOrEqual(20 + 190);
  });
  test("a sliver keeps its text instead", () =>
    expect(defendOptionPicture({ x: 0, y: 0, width: 180, height: 190 })).toBeNull());
});

describe("defendOptionSlots weights", () => {
  test("a stacked row with weight 2 gets twice a plain row's height, and the rows still fill the area", () => {
    const area = { x: 0, y: 0, width: 300, height: 308 };
    const slots = defendOptionSlots({ options: area, formFactor: "phone", columns: 1 }, 3, [1, 1, 2]);
    expect(slots[2]!.height).toBeCloseTo(slots[0]!.height * 2);
    const last = slots[2]!;
    expect(last.y + last.height).toBeCloseTo(area.y + area.height);
  });
});

describe("defendOptionFit (issue #125)", () => {
  test("a card whose text fits is drawn at its usual height, or its cell's when that is shorter", () => {
    expect(defendOptionFit(400, 150)).toEqual({ height: 190, scale: 1 });
    expect(defendOptionFit(120, 100)).toEqual({ height: 120, scale: 1 });
  });

  test("a card grows past its usual height to hold all of its text, while its cell has the room", () => {
    expect(defendOptionFit(400, 212)).toEqual({ height: 212, scale: 1 });
  });

  test("in a cell too short for the text, the text steps down to end exactly at the card's foot", () => {
    const fit = defendOptionFit(190, 212);
    expect(fit.height).toBe(190);
    expect(212 * fit.scale).toBeCloseTo(190);
  });
});

describe("defendChoiceLayout: the card that made the attack (#1342)", () => {
  test("a wide sheet puts it at the top of the rail, over the stack", () => {
    const layout = defendChoiceLayout({ x: 0, y: 0, width: 1440, height: 980 }, 2, true);
    expect(layout.source).not.toBeNull();
    expect(layout.source!.x).toBe(layout.stack.x);
    expect(layout.source!.y + layout.source!.height).toBeLessThan(layout.stack.y);
    expect(layout.stack.height).toBeGreaterThan(80);
  });

  test("a narrow sheet with room puts it between the header and the summary", () => {
    const layout = defendChoiceLayout({ x: 0, y: 0, width: 412, height: 924 }, 2, true);
    expect(layout.source).not.toBeNull();
    expect(layout.source!.y).toBeGreaterThanOrEqual(layout.header.y + layout.header.height);
    expect(layout.source!.y + layout.source!.height).toBeLessThan(layout.summary.y);
  });

  test("none without a source card, and none where the options would lose their floor", () => {
    expect(defendChoiceLayout({ x: 0, y: 0, width: 1440, height: 980 }, 2).source).toBeNull();
    // Six defenders do not leave a 375x667 sheet the room for a source card beside the options' compact grid.
    expect(defendChoiceLayout({ x: 0, y: 0, width: 375, height: 667 }, 6, true).source).toBeNull();
  });
});

describe("defendChoiceLayout: a phone held sideways (860x360, #1449)", () => {
  // The viewport the sheet gets under the top bar (about 30px of chrome).
  const viewport = { x: 0, y: 30, width: 860, height: 330 };

  test("takes the wide shape: the stack, the waiting line and CONFIRM in a rail beside the matchup and options", () => {
    const layout = defendChoiceLayout(viewport, 2);
    expect(layout.formFactor).toBe("phoneLandscape");
    expect(layout.stack.x).toBeGreaterThan(layout.summary.x + layout.summary.width - 1);
    expect(layout.commit.x).toBeCloseTo(layout.stack.x, 0);
  });

  test("the stack never covers the matchup or the options, and the options keep a readable height", () => {
    for (const count of [2, 3]) {
      const layout = defendChoiceLayout(viewport, count);
      const rects = [layout.header, layout.summary, layout.options, layout.stack, layout.waitingOn, layout.commit];
      rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b, j) => expect(rectsOverlap(a, b), `rect ${i} vs ${i + 1 + j}`).toBe(false)),
      );
      expect(layout.options.height).toBeGreaterThanOrEqual(110);
      expect(layout.summary.height).toBeGreaterThanOrEqual(90);
      const slots = defendOptionSlots(layout, count);
      expect(slots).toHaveLength(count);
      for (const slot of slots) expect(slot.height).toBeGreaterThanOrEqual(110);
    }
  });
});

test("an iPhone SE held sideways, with a lesson's strip under the sheet, keeps its options readable and apart (#1753)", () => {
  const layout = defendChoiceLayout({ x: 0, y: 40, width: 667, height: 375 - 72 - 40 }, 3, false, 2);
  const slots = defendOptionSlots(layout, 3);
  const rects = [layout.header, layout.summary, layout.stack, layout.waitingOn, layout.commit, ...slots];
  rects.forEach((a, i) =>
    rects.slice(i + 1).forEach((b, j) => expect(rectsOverlap(a, b), `rect ${i} vs ${i + 1 + j}`).toBe(false)),
  );
  for (const slot of slots) expect(slot.height).toBeGreaterThanOrEqual(76);
});

describe("defendChoiceLayout: four or five options on a phone held sideways (#1449 review S5)", () => {
  const viewport = { x: 0, y: 30, width: 860, height: 330 };

  test.each([4, 5, 6])(
    "%i options: two rows, cards tall enough for the compact shape, inside the options area",
    (count) => {
      const layout = defendChoiceLayout(viewport, count);
      expect(layout.formFactor).toBe("phoneLandscape");
      expect(layout.summary.height).toBe(84);
      const slots = defendOptionSlots(layout, count);
      expect(slots).toHaveLength(count);
      expect(new Set(slots.map((slot) => slot.y)).size).toBe(2);
      for (const slot of slots) {
        // The compact card (12px of padding) holds title and damage, what it exhausts, the HP line and one note line: 44 + 14.
        expect(slot.height - 12).toBeGreaterThanOrEqual(44 + 14);
        expect(slot.height).toBeLessThan(DEFEND_COMPACT_BELOW);
        expect(slot.width).toBeGreaterThanOrEqual(190);
        expect(slot.x).toBeGreaterThanOrEqual(layout.options.x - 0.5);
        expect(slot.x + slot.width).toBeLessThanOrEqual(layout.options.x + layout.options.width + 0.5);
        expect(slot.y + slot.height).toBeLessThanOrEqual(layout.options.y + layout.options.height + 0.5);
      }
    },
  );

  test("four options go two by two, not three and a lone card across", () => {
    const layout = defendChoiceLayout(viewport, 4);
    const slots = defendOptionSlots(layout, 4);
    expect(slots.filter((slot) => slot.y === slots[0]!.y)).toHaveLength(2);
  });

  test("two and three options keep their full cards (nothing compact)", () => {
    for (const count of [2, 3]) {
      const layout = defendChoiceLayout(viewport, count);
      expect(layout.summary.height).toBeGreaterThan(84);
      for (const slot of defendOptionSlots(layout, count)) {
        expect(slot.height).toBeGreaterThanOrEqual(DEFEND_COMPACT_BELOW);
      }
    }
  });
});

describe("defendChoiceLayout: four or five options on a 375x667 phone (#1449 review S5)", () => {
  const viewport = { x: 0, y: 30, width: 375, height: 637 };

  test.each([4, 5])(
    "%i options go two by two as compact cards, none overlapping, each readable at its own size",
    (count) => {
      const layout = defendChoiceLayout(viewport, count);
      const slots = defendOptionSlots(layout, count);
      expect(slots).toHaveLength(count);
      expect(new Set(slots.map((slot) => slot.x)).size).toBe(2);
      for (const slot of slots) {
        expect(slot.height).toBeLessThan(DEFEND_COMPACT_BELOW);
        expect(slot.height - 12).toBeGreaterThanOrEqual(44 + 14);
        expect(slot.width).toBeGreaterThanOrEqual(160);
      }
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) expect(rectsOverlap(slots[i]!, slots[j]!)).toBe(false);
      }
      const rects = [layout.header, layout.summary, layout.options, layout.stack, layout.waitingOn, layout.commit];
      rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b, j) => expect(rectsOverlap(a, b), `${i} vs ${i + 1 + j}`).toBe(false)),
      );
    },
  );

  test("two options stay one full row each (single column)", () => {
    const layout = defendChoiceLayout(viewport, 2);
    expect(layout.columns).toBe(1);
    const slots = defendOptionSlots(layout, 2);
    expect(new Set(slots.map((slot) => slot.x)).size).toBe(1);
  });

  test("three options go two by two as compact cards: three full rows here are 80px each, a stack scaled to half", () => {
    const layout = defendChoiceLayout(viewport, 3);
    expect(layout.columns).toBe(2);
    expect(layout.compact).toBe(true);
    const slots = defendOptionSlots(layout, 3);
    expect(new Set(slots.map((slot) => slot.x)).size).toBe(2);
    for (const slot of slots) expect(slot.height).toBeGreaterThanOrEqual(compactRowHeight(0));
  });
});

describe("defendChoiceLayout: compact cards hold their note lines, tablets keep full cards (#1449 review N2, N4)", () => {
  test("a compact card on a phone grows by a line for each note line it carries", () => {
    expect(compactRowHeight(0)).toBe(76);
    expect(compactRowHeight(1)).toBe(76);
    expect(compactRowHeight(2)).toBe(84);
    expect(compactRowHeight(3)).toBe(98);
  });

  test.each([4, 5, 6])(
    "%i options sideways: the cards hold two note lines, apart or sharing one (#1449 review)",
    (count) => {
      const layout = defendChoiceLayout({ x: 0, y: 30, width: 860, height: 330 }, count, false, 2);
      for (const slot of defendOptionSlots(layout, count)) {
        const bottom = slot.height - 6;
        // The keyword line's top as drawn, from the card's: a narrow card's smaller damage figure leaves it higher.
        const y = slot.width < 220 ? 54 : 57;
        expect(compactNotesShareLine(y, bottom)).toBe(true);
        expect(y + 12).toBeLessThanOrEqual(bottom);
        // The narrow cards of five or six options cannot hold both notes on one line: a smaller line each.
        if (slot.width < 220) expect(compactNotesStackSmall(y, bottom)).toBe(true);
      }
    },
  );

  test.each([4, 5])("%i options at 375x667 with two note lines: each compact card is tall enough for them", (count) => {
    const layout = defendChoiceLayout({ x: 0, y: 30, width: 375, height: 637 }, count, false, 2);
    const slots = defendOptionSlots(layout, count);
    for (const slot of slots) expect(slot.height).toBeGreaterThanOrEqual(compactRowHeight(2));
  });

  test.each([4, 5])(
    "%i options at 768x1024 go two by two as full cards, wide and tall enough for the scan",
    (count) => {
      const layout = defendChoiceLayout({ x: 0, y: 0, width: 768, height: 1024 }, count);
      expect(layout.formFactor).toBe("tabletPortrait");
      const slots = defendOptionSlots(layout, count);
      expect(new Set(slots.map((slot) => slot.x)).size).toBe(2);
      for (const slot of slots) {
        expect(slot.height).toBeGreaterThanOrEqual(DEFEND_COMPACT_BELOW);
        // Wide enough for `defendOptionPicture` to give the card its scan.
        expect(defendOptionPicture(slot)).not.toBeNull();
      }
    },
  );

  test("two and three options at 768x1024 stay single-column rows", () => {
    for (const count of [2, 3]) {
      const layout = defendChoiceLayout({ x: 0, y: 0, width: 768, height: 1024 }, count);
      expect(new Set(defendOptionSlots(layout, count).map((slot) => slot.x)).size).toBe(1);
    }
  });
});

describe("the shape the layout picks holds the lines it was told of, at the phone's minimum text size (#1449)", () => {
  // What is drawn is measured in e2e/defend-text-size.spec.ts; this is the choice of shape, from the layout's estimate.
  // The viewport the sheet gets under the top bar (about 30px of chrome), at the phones the issue names and a phone held
  // sideways. Six defenders on the shortest phone do not fit even as compact cards with their notes (the sheet's own
  // limit, `defendChoiceLayout`), so that case is not asked of it.
  const SIZES: readonly (readonly [string, number, number, readonly number[]])[] = [
    ["375x667", 375, 667, [2, 3, 4]],
    ["390x844", 390, 844, [2, 3, 4, 5, 6]],
    ["412x924", 412, 924, [2, 3, 4, 5, 6]],
    // 844px is the narrowest that holds three full cards across; below it three take one row of compact ones.
    ["780x360 sideways", 780, 360, [1, 2, 3, 4, 5, 6]],
    ["800x360 sideways", 800, 360, [1, 2, 3, 4, 5, 6]],
    ["812x375 sideways", 812, 375, [1, 2, 3, 4, 5, 6]],
    ["844x390 sideways", 844, 390, [1, 2, 3, 4, 5, 6]],
    ["860x360 sideways", 860, 360, [1, 2, 3, 4, 5, 6]],
  ];

  for (const [name, width, height, counts] of SIZES) {
    for (const count of counts) {
      // 3: every option shows its tag, its windows line and its Tough / Overkill / Retaliate line at once.
      for (const notes of [0, 1, 2, 3]) {
        test(`${name}, ${count} options, ${notes} note lines`, () => {
          const layout = defendChoiceLayout({ x: 0, y: 30, width, height: height - 30 }, count, false, notes);
          const weights = Array.from({ length: count }, () => defendFullCardNeed(notes));
          const slots = defendOptionSlots(layout, count, weights);
          expect(slots).toHaveLength(count);
          for (const slot of slots) {
            if (layout.compact) {
              // The compact card draws every text at its own size, down to the caption floor, never scaled: it needs only
              // the height of its notes (a phone held sideways lets two of them share a line: 70 is its least).
              expect(slot.height).toBeGreaterThanOrEqual(
                layout.formFactor === "phoneLandscape" ? 70 : compactRowHeight(notes),
              );
              expect(slot.width).toBeGreaterThanOrEqual(160);
            } else {
              // The full card's text stack is scaled by what `defendOptionFit` gives its cell: the smallest text on it is
              // the 9px label, which must stay at 8px or more.
              const fit = defendOptionFit(slot.height, defendFullCardNeed(notes));
              expect(fit.scale * typeRole.label.size).toBeGreaterThanOrEqual(minType.phoneLabel - 1e-9);
              expect(fit.scale).toBeGreaterThanOrEqual(DEFEND_MIN_SCALE - 1e-9);
            }
          }
        });
      }
    }
  }

  test("three options with every note on a 375x667 phone are a compact grid, not three rows scaled to about half", () => {
    const layout = defendChoiceLayout({ x: 0, y: 30, width: 375, height: 637 }, 3, false, 3);
    expect(layout.compact).toBe(true);
    expect(layout.columns).toBe(2);
    const rows = defendOptionSlots({ ...layout, columns: 1 }, 3);
    // Drawn as rows these would be this scale: the failure the grid replaces.
    expect(defendOptionFit(rows[0]!.height, defendFullCardNeed(3)).scale * typeRole.label.size).toBeLessThan(
      minType.phoneLabel,
    );
  });

  test("a roomy phone keeps full rows for three options, with notes or without", () => {
    for (const notes of [0, 1]) {
      const layout = defendChoiceLayout({ x: 0, y: 30, width: 412, height: 894 }, 3, false, notes);
      expect(layout.compact).toBe(false);
      expect(layout.columns).toBe(1);
    }
  });

  test.each([
    [768, 360],
    [780, 360],
    [800, 360],
    [812, 375],
  ])("three options at %ix%i, too narrow for three full cards, are one row of compact cards", (width, height) => {
    const layout = defendChoiceLayout({ x: 0, y: 30, width, height: height - 30 }, 3);
    expect(layout.compact).toBe(true);
    const slots = defendOptionSlots(layout, 3);
    expect(new Set(slots.map((slot) => slot.y)).size).toBe(1);
    // One row has the height for every note line a card can carry, a line each.
    for (const slot of slots) expect(slot.height).toBeGreaterThanOrEqual(compactRowHeight(4));
    // Two are wide enough for full cards.
    expect(defendChoiceLayout({ x: 0, y: 30, width, height: height - 30 }, 2).compact).toBe(false);
  });

  test("a phone held sideways keeps full cards for three options until the notes need more height than it has", () => {
    const viewport = { x: 0, y: 30, width: 860, height: 330 };
    expect(defendChoiceLayout(viewport, 3, false, 1).compact).toBe(false);
    expect(defendChoiceLayout(viewport, 3, false, 2).compact).toBe(true);
  });
});

test("sideways over a lesson's guide strip, Confirm and the answers stay clear of the strip (#1753)", () => {
  // 860x360 less Classic's corner buttons and the strip.
  const viewport = { x: 0, y: 44, width: 860, height: 246 };
  for (const count of [2, 3]) {
    const layout = defendChoiceLayout(viewport, count, false, 2);
    for (const rect of [layout.commit, layout.options]) expect(rect.y + rect.height).toBeLessThanOrEqual(290);
    expect(layout.stack.height).toBeGreaterThanOrEqual(44);
    expect(layout.options.height).toBeGreaterThanOrEqual(70);
  }
});
