import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { GameObjects: { Text: { prototype: {} } } } }));

import { installSafeWordWrap, safeWordWrap, widestLetter, type WordWrapper } from "./safe-word-wrap.js";

/** Every letter is 8px wide, as a monospace face would measure. */
const context = { measureText: (text: string) => ({ width: text.length * 8 }) } as unknown as CanvasRenderingContext2D;

/**
 * Phaser's `advancedWordWrap` reduced to what the guard depends on: words fill a line, a word wider than a line is
 * broken by letters, and a line too narrow for one letter throws the error from #1205.
 */
function phaserWrap(this: WordWrapper, text: string, ctx: CanvasRenderingContext2D, width: number): string {
  const measure = (s: string): number => ctx.measureText(s).width + s.length * this.letterSpacing;
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(" ")) {
    const next = line === "" ? word : `${line} ${word}`;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line !== "") lines.push(line);
    line = "";
    while (measure(word) > width) {
      let cut = word.length;
      while (cut > 0 && measure(word.slice(0, cut)) > width) cut--;
      if (cut === 0) throw new Error("wordWrapWidth < a single character");
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    line = word;
  }
  if (line !== "") lines.push(line);
  return lines.join("\n");
}

const label = (letterSpacing = 0): WordWrapper => ({ letterSpacing, advancedWordWrap: phaserWrap });

describe("safeWordWrap (#1205)", () => {
  it("wraps text that fits exactly as Phaser does, calling it once", () => {
    const original = vi.fn(phaserWrap);
    const wrap = safeWordWrap(original);
    expect(wrap.call(label(), "Sin defensa Magneto", context, 100)).toBe("Sin defensa\nMagneto");
    expect(original).toHaveBeenCalledTimes(1);
  });

  it("does not throw when the line is narrower than one letter: one letter to a line", () => {
    const wrap = safeWordWrap(phaserWrap);
    expect(() => phaserWrap.call(label(), "Coloso", context, 3)).toThrow("wordWrapWidth < a single character");
    expect(wrap.call(label(), "Coloso", context, 3)).toBe("C\no\nl\no\ns\no");
  });

  it("treats a negative width (a panel inset past its own padding) the same way", () => {
    const wrap = safeWordWrap(phaserWrap);
    expect(wrap.call(label(), "Sí no", context, -20)).toBe("S\ní\nn\no");
  });

  it("counts letter spacing in the width a letter needs", () => {
    const wrap = safeWordWrap(phaserWrap);
    expect(widestLetter("ab", context, 2)).toBe(10);
    expect(wrap.call(label(2), "ab", context, 9)).toBe("a\nb");
  });

  it("draws the text unwrapped when nothing can be laid out at all", () => {
    const wrap = safeWordWrap(() => {
      throw new Error("wordWrapWidth < a single character");
    });
    expect(wrap.call(label(), "Unus", context, 1)).toBe("Unus");
  });

  it("installs on the Text prototype once", () => {
    const proto = label();
    installSafeWordWrap(proto);
    const guarded = proto.advancedWordWrap;
    expect(guarded).not.toBe(phaserWrap);
    installSafeWordWrap(proto);
    expect(proto.advancedWordWrap).toBe(guarded);
    expect(proto.advancedWordWrap.call(proto, "Unus", context, 2)).toBe("U\nn\nu\ns");
  });

  it("passes any other error through", () => {
    const wrap = safeWordWrap(() => {
      throw new TypeError("splitRegExp is undefined");
    });
    expect(() => wrap.call(label(), "Unus", context, 1)).toThrow(TypeError);
  });
});

/**
 * Phaser's own `advancedWordWrap`, read from its source: the guard's promise (the retry at one letter's width never
 * throws) holds only as long as Phaser shaves a word the way it does today, so a Phaser update that changes it fails
 * here. `phaser` itself can't load without a browser, hence the source.
 */
function realPhaserWrap(): (text: string, ctx: CanvasRenderingContext2D, width: number) => string {
  const root = dirname(createRequire(import.meta.url).resolve("phaser/package.json"));
  const source = readFileSync(join(root, "src/gameobjects/text/Text.js"), "utf8");
  const start = source.indexOf("advancedWordWrap: function");
  const end = source.indexOf("basicWordWrap: function", start);
  const body = source.slice(start + "advancedWordWrap: ".length, end);
  return new Function(`return (${body.slice(0, body.lastIndexOf("},") + 1)});`)();
}

describe("safeWordWrap over Phaser's real wrap", () => {
  const phaser = realPhaserWrap();
  const self = (letterSpacing = 0) => ({
    letterSpacing,
    splitRegExp: /(?:\r\n|\r|\n)/,
    advancedWordWrap: phaser,
  });

  it("throws on its own and wraps a letter to a line once guarded", () => {
    expect(() => phaser.call(self(), "Sin defensa", context, 3)).toThrow("wordWrapWidth < a single character");
    const wrap = safeWordWrap(phaser);
    expect(wrap.call(self(), "Sin defensa", context, 3)).toBe("S\ni\nn\nd\ne\nf\ne\nn\ns\na");
    expect(wrap.call(self(1), "Unus", context, 2)).toBe("U\nn\nu\ns");
    expect(wrap.call(self(), "Sin defensa", context, 100)).toBe("Sin defensa");
  });
});
