import { describe, expect, test } from "vitest";
import { hit } from "../tokens.js";
import { formBoxLayout, formStatsWidth, type FormBoxLayout, type FormShape } from "./form-box-layout.js";
import { FORM_PICKERS } from "./form-picker.js";
import type { Rect } from "./layout.js";

const TINY: FormShape = { size: "tiny", wide: false, stats: 3 };
const GIANT: FormShape = { size: "giant", wide: false, stats: 3 };
const ALTER_EGO: FormShape = { size: "plain", wide: false, stats: 1 };
const PLAIN: FormShape = { size: "plain", wide: false, stats: 3 };
const FOLD_OUT: FormShape = { size: "plain", wide: true, stats: 3 };

/** The prompt's corner of the table on each kind of screen, about as the two layouts have it. */
const SCREENS = {
  "iPhone SE": { screen: { width: 375, height: 667 }, prompt: { x: 6, y: 540, width: 363, height: 120 } },
  Pixel: { screen: { width: 412, height: 924 }, prompt: { x: 6, y: 790, width: 400, height: 126 } },
  "Pixel sideways": { screen: { width: 924, height: 412 }, prompt: { x: 8, y: 350, width: 908, height: 56 } },
  "tablet upright": { screen: { width: 768, height: 1024 }, prompt: { x: 380, y: 880, width: 380, height: 136 } },
  tablet: { screen: { width: 1024, height: 768 }, prompt: { x: 640, y: 620, width: 376, height: 140 } },
  desktop: { screen: { width: 1440, height: 980 }, prompt: { x: 1050, y: 800, width: 384, height: 172 } },
  ultrawide: { screen: { width: 3440, height: 1440 }, prompt: { x: 3040, y: 1260, width: 392, height: 172 } },
} as const;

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

function expectReadable(layout: FormBoxLayout, forms: readonly FormShape[], screen: Rect): void {
  expect(within(layout.box, screen)).toBe(true);
  expect(within(layout.cancel, layout.box)).toBe(true);
  expect(layout.cancel.height).toBeGreaterThanOrEqual(hit.target);
  const parts = [layout.title, layout.cancel, ...layout.slots.map((slot) => slot.rect)];
  parts.forEach((part, i) => parts.slice(i + 1).forEach((other) => expect(apart(part, other)).toBe(true)));
  layout.slots.forEach(({ rect, picture, name, stats }, i) => {
    expect(within(rect, screen)).toBe(true);
    expect(within(picture, rect)).toBe(true);
    expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(hit.target);
    if (!name || !stats) return;
    expect(within(name, rect)).toBe(true);
    const row = { x: stats.x, y: stats.y, width: formStatsWidth(forms[i]!.stats, stats.icon), height: stats.icon };
    expect(within(row, rect)).toBe(true);
    expect(apart(row, name)).toBe(true);
  });
}

describe.each(Object.entries(SCREENS))("on a %s", (_name, { screen, prompt }) => {
  const whole = { x: 0, y: 0, ...screen };

  test.each(FORM_PICKERS)("%s: every pair of forms fits, in the look picked", (picker) => {
    for (const forms of [
      [TINY, GIANT],
      [TINY, ALTER_EGO],
      [ALTER_EGO, GIANT],
      [PLAIN, FOLD_OUT],
      [ALTER_EGO, FOLD_OUT],
      [ALTER_EGO, PLAIN],
    ]) {
      const layout = formBoxLayout(picker, prompt, screen, forms)!;
      expect(layout.picker).toBe(picker);
      expect(layout.box.y + layout.box.height).toBe(prompt.y + prompt.height);
      expectReadable(layout, forms, whole);
    }
  });

  test("a pack's hero with three other forms is still asked in pictures", () => {
    const forms = [ALTER_EGO, PLAIN, PLAIN];
    for (const picker of FORM_PICKERS) expectReadable(formBoxLayout(picker, prompt, screen, forms)!, forms, whole);
  });
});

test("a giant form has more room than a tiny one, whichever way forms are shown as pictures", () => {
  const { screen, prompt } = SCREENS.desktop;
  for (const picker of ["panels", "cards"] as const) {
    const [tiny, giant] = formBoxLayout(picker, prompt, screen, [TINY, GIANT])!.slots;
    expect(giant!.rect.width).toBeGreaterThan(tiny!.rect.width);
    expect(giant!.rect.height).toBeGreaterThan(tiny!.rect.height);
  }
});

test("more forms than any picture has room for are left to buttons of words", () => {
  const { screen, prompt } = SCREENS["Pixel sideways"];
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
