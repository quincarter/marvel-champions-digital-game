import { describe, expect, test } from "vitest";
import type { TableLayout } from "../table-layouts/table-layout.js";
import { hit } from "../tokens.js";
import { formBoxCover, formBoxLayout, formStatsWidth, type FormBoxLayout, type FormShape } from "./form-box-layout.js";
import { FORM_PICKERS } from "./form-picker.js";
import type { Rect, TableSide } from "./layout.js";
import {
  highestOver,
  isLowSide,
  NAME_LINE,
  PILL_HEIGHT,
  planSideStack,
  sideSizes,
  TAG_DROP,
  TAG_ROOM,
} from "./side-panel-layout.js";
import { holdTableDensity, type TableDensity } from "./table-density.js";
import type { VillainPanel } from "./board-model.js";
import { highestOverDrawn, villainSides } from "./shared-side.js";
import { sideAbove } from "./table-targeting.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { currentTableLayout, DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS, useTableLayout } from "../table-layouts/index.js";

const TINY: FormShape = { size: "tiny", wide: false, stats: 3, hand: true };
const GIANT: FormShape = { size: "giant", wide: false, stats: 3, hand: true };
const ALTER_EGO: FormShape = { size: "plain", wide: false, stats: 1, hand: true };
/** One of Spectrum's energy forms: a card of its own that adds to one stat. */
const ENERGY: FormShape = { size: "plain", wide: false, stats: 1, hand: false };
const PLAIN: FormShape = { size: "plain", wide: false, stats: 3, hand: true };
const FOLD_OUT: FormShape = { size: "plain", wide: true, stats: 3, hand: true };

const villain = (id: string) => ({ panel: { instanceId: id }, defeated: false }) as unknown as VillainPanel;
const VILLAINS = [villain("a"), villain("b")];
const TWO_VILLAINS = { villain: VILLAINS[0]!.panel, villains: VILLAINS };

/** Every kind of screen, and whether the player has the Tablet density on it. */
const SCREENS: Readonly<Record<string, readonly [number, number, TableDensity?]>> = {
  "iPhone SE": [375, 667],
  "iPhone SE sideways": [667, 375],
  Pixel: [412, 924],
  "Pixel sideways": [924, 412],
  "a tablet upright": [768, 1024],
  "a large tablet upright": [1024, 1366],
  "a tablet": [1024, 768],
  "a TV in couch mode at 200%": [960, 540],
  "a TV in couch mode at a saved 300%": [889, 500],
  "a low desktop at the Tablet density": [1280, 720, "tablet"],
  "a desktop": [1440, 900],
  "a desktop at the Tablet density": [1440, 900, "tablet"],
  "an ultrawide": [2560, 1080],
  "an ultrawide at the Tablet density": [2560, 1080, "tablet"],
  "a large ultrawide": [3440, 1440],
  "a large ultrawide at the Tablet density": [3440, 1440, "tablet"],
};
/** Every table that asks it in the yellow box. */
const TABLES = TABLE_LAYOUTS.filter((choice) => choice.formPickers);
const loaded = new Map(await Promise.all(TABLES.map(async (choice) => [choice.id, await choice.load()] as const)));

/** Where a table asks its questions on that screen; no place of their own where it asks them over the hand. */
function askedOn(table: TableLayout, name: string) {
  const [width, height, density = "desktop"] = SCREENS[name]!;
  const screen = { x: 0, y: 0, width, height };
  const atRest = currentTableLayout();
  holdTableDensity(density);
  useTableLayout("asked", table);
  try {
    const { prompt, targetFoot, sides } = boardLayout(screen, { playerCount: 1 });
    return { screen, sides, prompt: prompt ?? targetFoot?.box };
  } finally {
    useTableLayout(DEFAULT_TABLE_LAYOUT_ID, atRest);
    holdTableDensity("desktop");
  }
}

const questionOn = (table: string, name: string) => {
  const { prompt, ...asked } = askedOn(loaded.get(table)!, name);
  return { ...asked, prompt: prompt! };
};

test("Forms is offered on exactly the tables that ask in the yellow box", async () => {
  for (const choice of TABLE_LAYOUTS) {
    const table = await choice.load();
    for (const name of Object.keys(SCREENS))
      expect(askedOn(table, name).prompt !== undefined, `${choice.id} on ${name}`).toBe(choice.formPickers === true);
  }
});

const within = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;
const apart = (a: Rect, b: Rect): boolean =>
  a.x + a.width <= b.x + 0.5 ||
  b.x + b.width <= a.x + 0.5 ||
  a.y + a.height <= b.y + 0.5 ||
  b.y + b.height <= a.y + 0.5;

/** A side's name, health, stats and a row of statuses stand between its corner tag and the box. */
function expectWordsClear(side: TableSide, cover: Rect): void {
  const { info, lifted } = sideAbove(side, cover);
  const ceiling = side.rect.y + TAG_DROP + PILL_HEIGHT + TAG_ROOM;
  const stackIn = (at: Rect) => {
    const { nameSize, ...sizes } = sideSizes(at, ceiling, 3);
    const nameHeight = Math.ceil(nameSize * NAME_LINE);
    return {
      ...planSideStack({ info: at, ceiling, ...sizes, nameHeight, pillsHeight: PILL_HEIGHT, blocks: [] }),
      sizes,
    };
  };
  const stack = stackIn(lifted ?? info);
  expect(stack.top).toBeGreaterThanOrEqual(ceiling);
  if (lifted) expect(stack.stat!.y + stack.stat!.height).toBeLessThanOrEqual(cover.y);
  // Nothing gets smaller while there is height to spare.
  if (stack.top > ceiling + 60) expect(stack.sizes).toEqual(stackIn(info).sizes);
}

function expectReadable(layout: FormBoxLayout, forms: readonly FormShape[], screen: Rect): void {
  expect(within(layout.box, screen)).toBe(true);
  for (const out of layout.outs) {
    expect(within(out, layout.box)).toBe(true);
    expect(out.height).toBeGreaterThanOrEqual(hit.target);
  }
  if (layout.note) {
    expect(within(layout.note, screen)).toBe(true);
    expect(layout.note.width).toBeGreaterThan(90);
  }
  const parts = [
    ...(layout.note ? [layout.note] : []),
    layout.title,
    ...layout.outs,
    ...layout.slots.map((slot) => slot.rect),
  ];
  parts.forEach((part, i) => parts.slice(i + 1).forEach((other) => expect(apart(part, other)).toBe(true)));
  layout.slots.forEach(({ rect, picture, name, stats }, i) => {
    expect(within(rect, screen)).toBe(true);
    expect(within(picture, rect)).toBe(true);
    expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(hit.target);
    if (!name || !stats) return;
    expect(within(name, rect)).toBe(true);
    const row = { x: stats.x, y: stats.y, width: formStatsWidth(forms[i]!, stats.icon), height: stats.icon };
    expect(within(row, rect)).toBe(true);
    expect(apart(row, name)).toBe(true);
  });
}

describe.each(TABLES.flatMap(({ id: table }) => Object.keys(SCREENS).map((name) => [table, name] as const)))(
  "%s on %s",
  (table, name) => {
    const { screen, prompt, sides } = questionOn(table, name);
    const both = sides ? [sides.hero, sides.villain] : [];
    const highest = Math.max(0, ...both.map(highestOver));
    const tall = both.filter((side) => !isLowSide(side));

    test.each(FORM_PICKERS)("%s: every pair of forms fits, in the look picked", (picker) => {
      for (const forms of [
        [TINY, GIANT],
        [TINY, ALTER_EGO],
        [ALTER_EGO, GIANT],
        [PLAIN, FOLD_OUT],
        [ALTER_EGO, FOLD_OUT],
        [ALTER_EGO, PLAIN],
      ]) {
        const layout = formBoxLayout(picker, prompt, screen, forms, highest)!;
        expect(layout.picker).toBe(picker);
        expect(layout.box.y + layout.box.height).toBe(prompt.y + prompt.height);
        expectReadable(layout, forms, screen);
        for (const side of tall) expectWordsClear(side, formBoxCover(layout));
        // Closed up to its forms, however much of the screen's foot the question has.
        const across = layout.slots.reduce((sum, { rect }) => sum + rect.width, 0);
        expect(layout.box.width).toBeLessThanOrEqual(across * 1.75 + 170);
      }
    });

    test.each(FORM_PICKERS)("%s: a card's question fits with all its ways out, in the look picked", (picker) => {
      for (const forms of [
        [ENERGY, ENERGY, ENERGY],
        [ENERGY, ENERGY],
        [TINY, GIANT],
        [PLAIN, FOLD_OUT],
      ])
        for (const outs of [1, 2]) {
          const layout = formBoxLayout(picker, prompt, screen, forms, highest, outs, true)!;
          expect(layout?.picker, `${forms.length} forms, ${outs} ways`).toBe(picker);
          expect(layout.outs).toHaveLength(outs);
          expectReadable(layout, forms, screen);
          for (const side of tall) expectWordsClear(side, formBoxCover(layout));
        }
    });

    test("a pack's hero with three other forms is asked in pictures wherever they can be read", () => {
      const forms = [ALTER_EGO, PLAIN, PLAIN];
      for (const picker of FORM_PICKERS) {
        const layout = formBoxLayout(picker, prompt, screen, forms, highest);
        if (layout) {
          expectReadable(layout, forms, screen);
          for (const side of tall) expectWordsClear(side, formBoxCover(layout));
        } else expect(name).toBe("iPhone SE sideways");
      }
    });

    const two = sides && villainSides(sides, TWO_VILLAINS);
    if (two?.other)
      test("the active of two villains keeps his words clear of the box and of the other's band", () => {
        const top = highestOverDrawn(sides, TWO_VILLAINS);
        for (const picker of FORM_PICKERS)
          for (const forms of [
            [TINY, GIANT],
            [ENERGY, ENERGY, ENERGY],
          ]) {
            const layout = formBoxLayout(picker, prompt, screen, forms, top)!;
            expectReadable(layout, forms, screen);
            expectWordsClear(two.main, formBoxCover(layout));
          }
      });
  },
);

test("on Face-off two villains share a side at a desktop, and a box may stand less high there", () => {
  const sides = questionOn("face-off", "a desktop").sides!;
  expect(villainSides(sides, TWO_VILLAINS).other).not.toBeNull();
  const alone = highestOverDrawn(sides, { ...TWO_VILLAINS, villains: VILLAINS.slice(0, 1) });
  expect(alone).toBe(Math.max(highestOver(sides.hero), highestOver(sides.villain)));
  expect(highestOverDrawn(sides, TWO_VILLAINS)).toBeGreaterThan(alone);
});

test("a giant form has more room than a tiny one, whichever way forms are shown as pictures", () => {
  const { screen, prompt } = questionOn(TABLES[0]!.id, "a desktop");
  for (const picker of ["panels", "cards"] as const) {
    const [tiny, giant] = formBoxLayout(picker, prompt, screen, [TINY, GIANT])!.slots;
    expect(giant!.rect.width).toBeGreaterThan(tiny!.rect.width);
    expect(giant!.rect.height).toBeGreaterThan(tiny!.rect.height);
  }
});

test("more forms than any picture has room for are left to buttons of words", () => {
  const { screen, prompt } = questionOn(TABLES[0]!.id, "Pixel sideways");
  expect(
    formBoxLayout(
      "panels",
      prompt,
      screen,
      Array.from({ length: 9 }, () => PLAIN),
    ),
  ).toBeNull();
  expect(formBoxLayout("panels", prompt, screen, [])).toBeNull();
});
