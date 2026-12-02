// @vitest-environment happy-dom
/** The Aftermath's DOM comic stage: settle, crossfade, reveal, lettering and the cut paths, with a recording fake for `animate`. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ComicReaderStepView } from "../../../view/comic-reader-model.js";
import { ComicStage, type ComicStageInput } from "./comic-stage.js";
import { cssTransformOf, lerpTransform, stageFramingOf } from "./comic-framing.js";

class FakeAnimation {
  onfinish: (() => void) | null = null;
  canceled = false;
  committed = false;
  progress = 0;
  finished: Promise<FakeAnimation> = Promise.resolve(this);
  effect = { getComputedTiming: () => ({ progress: this.progress }) };
  cancel(): void {
    this.canceled = true;
  }
  commitStyles(): void {
    this.committed = true;
  }
  finish(): void {
    this.onfinish?.();
  }
}

interface Recorded {
  readonly target: Element;
  readonly keyframes: Keyframe[];
  readonly duration: number;
  readonly animation: FakeAnimation;
}

const SIZE = { width: 900, height: 450 };
const SOURCE = { width: 1500, height: 1000 };
const failing = new Set<string>();
let recorded: Recorded[] = [];
const originalAnimate = Object.getOwnPropertyDescriptor(Element.prototype, "animate");

const step = (
  file: string,
  panel: { x: number; y: number; w: number; h: number },
  extra: Partial<ComicReaderStepView> = {},
): ComicReaderStepView =>
  ({
    page: { file, width: SOURCE.width, height: SOURCE.height, beats: [] },
    panel,
    pan: null,
    caption: null,
    lines: [],
    sfx: null,
    pageLabel: "",
    beatLabel: "",
    counterLabel: "",
    credit: null,
    ...extra,
  }) as ComicReaderStepView;

const WHOLE = { x: 0, y: 0, w: 1500, h: 1000 };
const FITS = { x: 0, y: 0, w: 900, h: 450 };

const input = (s: ComicReaderStepView, src = `${s.page.file}.png`, reducedMotion = false): ComicStageInput => ({
  step: s,
  picture: { src },
  reducedMotion,
});

const makeStage = (): HTMLElement => {
  const stage = document.createElement("div");
  Object.defineProperty(stage, "clientWidth", { value: SIZE.width, configurable: true });
  Object.defineProperty(stage, "clientHeight", { value: SIZE.height, configurable: true });
  document.body.append(stage);
  return stage;
};

const imagesOf = (stage: HTMLElement): HTMLImageElement[] => [...stage.querySelectorAll("img")];
const layerOf = (stage: HTMLElement): HTMLElement => stage.querySelector("[data-comic-layer]")!;
const animationsOn = (target: Element): Recorded[] => recorded.filter((entry) => entry.target === target);
const transformOf = (entry: Recorded): string => String(entry.keyframes[0]!.transform);

beforeEach(() => {
  recorded = [];
  failing.clear();
  const source = (img: HTMLImageElement): boolean => !failing.has(img.getAttribute("src") ?? "");
  Object.defineProperty(HTMLImageElement.prototype, "complete", {
    configurable: true,
    get(this: HTMLImageElement) {
      return source(this);
    },
  });
  Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
    configurable: true,
    get(this: HTMLImageElement) {
      return source(this) ? SOURCE.width : 0;
    },
  });
  Object.defineProperty(HTMLImageElement.prototype, "naturalHeight", {
    configurable: true,
    get(this: HTMLImageElement) {
      return source(this) ? SOURCE.height : 0;
    },
  });
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value(this: Element, keyframes: Keyframe[], options: { duration: number }) {
      const animation = new FakeAnimation();
      recorded.push({ target: this, keyframes, duration: options.duration, animation });
      return animation as unknown as Animation;
    },
  });
});

afterEach(() => {
  if (originalAnimate) Object.defineProperty(Element.prototype, "animate", originalAnimate);
  else delete (Element.prototype as { animate?: unknown }).animate;
  document.body.replaceChildren();
});

describe("the Aftermath comic stage", () => {
  it("starts a settle from where the picture is now, and holds the lettering back until it arrives", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    const a = step("p1", WHOLE);
    comic.show(stage, input(a));
    const framingA = stageFramingOf(a, SIZE, SOURCE, false);
    const img = imagesOf(stage)[0]!;
    const reveal = animationsOn(img)[0]!;
    expect(reveal.duration).toBe(3200);
    reveal.animation.progress = 0.5;

    const b = step("p1", FITS, { caption: "Later" });
    comic.show(stage, input(b));
    const settle = animationsOn(img).find((entry) => entry.duration === 700)!;
    expect(transformOf(settle)).toBe(cssTransformOf(lerpTransform(framingA.start, framingA.end, 0.5)));
    expect(reveal.animation.canceled).toBe(true);
    expect(comic.isSettling()).toBe(true);
    expect(stage.querySelector("[data-caption]")).toBeNull();

    settle.animation.finish();
    expect(comic.isSettling()).toBe(false);
    expect(stage.querySelector("[data-caption]")?.textContent).toBe("Later");
  });

  it("jumps a settle to the framing start and paints the lettering on skipAhead", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    comic.show(stage, input(step("p1", WHOLE)));
    const img = imagesOf(stage)[0]!;
    const b = step("p1", FITS, { caption: "Skipped" });
    comic.show(stage, input(b));
    expect(comic.isSettling()).toBe(true);

    comic.skipAhead();
    expect(comic.isSettling()).toBe(false);
    expect(img.style.transform).toBe(cssTransformOf(stageFramingOf(b, SIZE, SOURCE, false).start));
    expect(animationsOn(img).find((entry) => entry.duration === 700)!.animation.canceled).toBe(true);
    expect(stage.querySelector("[data-caption]")?.textContent).toBe("Skipped");
  });

  it("crossfades a page turn and removes the outgoing window when the new one has arrived", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    comic.show(stage, input(step("p1", FITS)));
    comic.show(stage, input(step("p2", FITS)));
    const [outgoing, incoming] = imagesOf(stage);
    expect(imagesOf(stage)).toHaveLength(2);
    const fades = recorded.filter((entry) => entry.duration === 450);
    expect(fades).toHaveLength(2);
    expect(fades.map((entry) => entry.target)).toEqual([incoming!.parentElement, outgoing!.parentElement]);
    expect(comic.isSettling()).toBe(true);

    fades[0]!.animation.finish();
    expect(imagesOf(stage)).toEqual([incoming]);
    expect(outgoing!.isConnected).toBe(false);
    expect(comic.isSettling()).toBe(false);
  });

  it("keeps the outgoing picture where it was when a page turn comes mid-reveal", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    const a = step("p1", WHOLE);
    comic.show(stage, input(a));
    const framingA = stageFramingOf(a, SIZE, SOURCE, false);
    const outgoing = imagesOf(stage)[0]!;
    animationsOn(outgoing)[0]!.animation.progress = 0.5;

    comic.show(stage, input(step("p2", FITS)));
    expect(outgoing.isConnected).toBe(true);
    expect(outgoing.style.transform).toBe(cssTransformOf(lerpTransform(framingA.start, framingA.end, 0.5)));
    expect(outgoing.style.transform).not.toBe(cssTransformOf(framingA.end));
  });

  it("drops the outgoing page when the new page's picture fails with nothing to retry", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    comic.show(stage, input(step("p1", FITS)));
    const outgoing = imagesOf(stage)[0]!;
    failing.add("bad.png");
    comic.show(stage, input(step("p2", FITS), "bad.png"));
    const incoming = imagesOf(stage).find((img) => img !== outgoing)!;

    incoming.onerror?.(new Event("error"));
    expect(outgoing.isConnected).toBe(false);
    expect(imagesOf(stage)).toEqual([incoming]);
  });

  it("removes the outgoing page behind a blank or a placeholder beat", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    comic.show(stage, input(step("p1", FITS)));
    comic.show(stage, input(step("p2", FITS)));
    const outgoing = imagesOf(stage)[0]!;
    comic.show(stage, { step: step("p3", FITS), picture: null, reducedMotion: false });
    expect(outgoing.isConnected).toBe(false);
    expect(layerOf(stage).querySelector("[data-caption]")).toBeNull();

    const other = makeStage();
    const second = new ComicStage();
    second.show(other, input(step("p1", FITS)));
    second.show(other, input(step("p2", FITS)));
    const leaving = imagesOf(other)[0]!;
    const noted = step("p3", FITS);
    (noted.page as { note?: string }).note = "Art to come";
    second.show(other, { step: noted, picture: null, reducedMotion: false });
    expect(leaving.isConnected).toBe(false);
    expect(other.textContent).toContain("Art to come");
  });

  it("treats an empty note as no placeholder", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    const empty = step("p1", FITS);
    (empty.page as { note?: string }).note = "";
    comic.show(stage, { step: empty, picture: null, reducedMotion: false });
    expect(stage.querySelector("[style*='dashed']")).toBeNull();
  });

  it("cuts to the contained panel with no animation under reduced motion", () => {
    const stage = makeStage();
    const comic = new ComicStage();
    const a = step("p1", { x: 200, y: 100, w: 400, h: 400 });
    comic.show(stage, input(a, "p1.png", true));
    const framing = stageFramingOf(a, SIZE, SOURCE, true);
    const img = imagesOf(stage)[0]!;
    expect(framing.mode).toBe("contain");
    expect(recorded).toHaveLength(0);
    expect(comic.isSettling()).toBe(false);
    expect(img.parentElement!.style.width).toBe(`${framing.window.width}px`);
    expect(img.parentElement!.style.left).toBe(`${framing.window.x}px`);
    expect(img.style.transform).toBe(cssTransformOf(framing.start));
  });
});
