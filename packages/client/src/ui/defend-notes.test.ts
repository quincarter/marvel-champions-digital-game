import type Phaser from "phaser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n/translate.js";
import { drawDefendReminders } from "./defend-notes.js";

const lang = vi.hoisted(() => ({ now: "en" as "en" | "es" }));
vi.mock("../art/art-source.js", async (actual) => ({
  ...(await actual<typeof import("../art/art-source.js")>()),
  artLanguageNow: () => lang.now,
}));

vi.mock("phaser", () => ({ default: { Scene: class {} }, Scene: class {} }));
vi.mock("./rex.js", () => ({}));

/** Each character 6px wide at any size, lines 12px tall: enough of Phaser's Text for word wrap and the fit. */
const CHAR = 6;
const LINE = 12;

class FakeText {
  wrapWidth: number | null = null;
  maxLines = 0;
  destroyed = false;
  readonly style = { fontSize: "10px" };
  constructor(
    readonly x: number,
    readonly y: number,
    public text: string,
  ) {}
  setWordWrapWidth(width: number): this {
    this.wrapWidth = width;
    return this;
  }
  setMaxLines(lines: number): this {
    this.maxLines = lines;
    return this;
  }
  setText(text: string): this {
    this.text = text;
    return this;
  }
  setFontSize(size: number | string): this {
    this.style.fontSize = `${size}px`;
    return this;
  }
  getWrappedText(): string[] {
    if (this.wrapWidth === null) return [this.text];
    const lines: string[] = [];
    let line = "";
    for (const word of this.text.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && next.length * CHAR > this.wrapWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  #shown(): string[] {
    const lines = this.getWrappedText();
    return this.maxLines > 0 ? lines.slice(0, this.maxLines) : lines;
  }
  get width(): number {
    return Math.max(...this.#shown().map((line) => line.length * CHAR));
  }
  get height(): number {
    return this.#shown().length * LINE;
  }
  destroy(): void {
    this.destroyed = true;
  }
}

function fakeScene(): { scene: Phaser.Scene; made: FakeText[] } {
  const made: FakeText[] = [];
  const scene = {
    add: {
      text: (x: number, y: number, text: string) => {
        const object = new FakeText(x, y, text);
        made.push(object);
        return object;
      },
    },
  } as unknown as Phaser.Scene;
  return { scene, made };
}

const REMINDER = "Jessica Jones: Gather Evidence — Response: After you use a basic power, place 1 threat";

describe("drawDefendReminders on a narrow card (#1544)", () => {
  afterEach(() => {
    lang.now = "en";
  });

  for (const language of ["en", "es"] as const) {
    it(`keeps the heading inside the card's width, wrapping it (${language})`, () => {
      lang.now = language;
      const { scene, made } = fakeScene();
      const width = 120;
      drawDefendReminders(scene, 0, 0, width, 400, [REMINDER], ["Gather Evidence"], 11);
      const heading = made[0]!;
      expect(heading.text).toBe(t("combat.windows").toUpperCase());
      expect(heading.destroyed).toBe(false);
      expect(heading.getWrappedText().length).toBeGreaterThan(1);
      expect(heading.width).toBeLessThanOrEqual(width);
      // The reminder starts under the whole heading, not over its second line.
      expect(made[1]!.y).toBeGreaterThanOrEqual(heading.height);
    });
  }

  it("falls back to the short form when the wrapped heading leaves no room for a reminder", () => {
    const { scene, made } = fakeScene();
    // A one-line reminder in 35px: under a one-line heading it would fit, under the wrapped two-line heading it does not.
    drawDefendReminders(scene, 0, 0, 120, 35, ["Gather Evidence"], ["Gather Evidence"], 11);
    const heading = made[0]!;
    expect(heading.destroyed).toBe(true);
    const short = made.filter((object) => !object.destroyed);
    expect(short).toHaveLength(1);
    expect(short[0]!.text).toBe(t("combat.windowsCountOne"));
  });
});
