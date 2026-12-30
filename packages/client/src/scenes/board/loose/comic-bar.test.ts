import { expect, it, vi } from "vitest";
import { ComicBar, type ComicBarReading } from "./comic-bar.js";

vi.mock("phaser", () => ({ default: {} }));

/** A bar `width` wide reading 12 of 12, on a scene that keeps the shapes filled and the words set. */
function barDrawn(width: number, reading: Partial<ComicBarReading>): { shapes: number; words: string; scale: number } {
  let shapes = 0;
  const graphics: object = new Proxy(
    {},
    { get: (_t, key) => () => ((shapes += key === "fillPath" ? 1 : 0), graphics) },
  );
  const texts: ReturnType<typeof textOf>[] = [];
  const textOf = (size: number) => {
    const text = {
      text: "",
      scale: 1,
      padding: { right: 0 },
      style: { strokeThickness: 3 },
      height: size,
      get width() {
        return text.text.length * size * 0.6;
      },
      getTextMetrics: () => ({ ascent: size }),
      setText: (words: string) => ((text.text = words), text),
      setScale: (scale: number) => ((text.scale = scale), text),
      setOrigin: () => text,
      setStroke: () => text,
      setPosition: () => text,
    };
    return text;
  };
  const scene = {
    add: {
      graphics: () => graphics,
      text: (_x: number, _y: number, _words: string, style: { fontSize: string | number }) => {
        texts.push(textOf(Number.parseFloat(String(style.fontSize))));
        return texts.at(-1);
      },
    },
  } as unknown as Phaser.Scene;
  const look = { fill: 0, alpha: 1, edge: { width: 1, color: 0 } } as unknown as ConstructorParameters<
    typeof ComicBar
  >[2];
  new ComicBar(scene, { x: 0, y: 0, width, height: 16 }, look).show({
    now: 12,
    max: 12,
    number: "12",
    rest: " / 12",
    ...reading,
  });
  return { shapes, words: texts.map(({ text }) => text).join(""), scale: texts[0]!.scale };
}

it("draws the shield beside the words where they fit, and without them on a short bar", () => {
  expect(barDrawn(260, { shield: "Can't be hurt" }).words).toContain("CAN'T BE HURT");
  for (const width of [260, 94, 30]) {
    const [plain, shielded] = [barDrawn(width, {}), barDrawn(width, { shield: "Can't be hurt" })];
    expect(shielded.shapes, `${width} px`).toBeGreaterThan(plain.shapes);
    if (width < 260) expect(shielded.words, `${width} px`).toBe(plain.words);
  }
});

it("leaves the numbers of a very narrow bar the size they are without the shield", () => {
  expect(barDrawn(30, { shield: "Can't be hurt" }).scale).toBe(barDrawn(30, {}).scale);
});
