// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageFade } from "./page-fade.js";

const settings = vi.hoisted(() => ({ reducedMotion: false }));
vi.mock("../session.js", () => ({ appSession: () => ({ settings }) }));

const overlay = (): HTMLElement => document.querySelector<HTMLElement>(".mc-page-fade")!;

afterEach(() => {
  document.body.replaceChildren();
  settings.reducedMotion = false;
});

describe("PageFade", () => {
  it("starts on the void, taking no press (a screen on the void is pressable, as a Phaser one is)", () => {
    const host = document.body;
    const fade = new PageFade(host);
    expect(fade.opacity).toBe(1);
    expect(overlay().style.pointerEvents).toBe("none");
  });

  it("fades in linearly over the screen fade, and lets the page take presses", () => {
    const fade = new PageFade(document.body);
    fade.in();
    expect(fade.opacity).toBe(0);
    expect(overlay().style.transition).toBe("opacity 200ms linear");
    expect(overlay().style.pointerEvents).toBe("none");
  });

  it("fades out to the camera's colour for the length of its fade, blocking presses", () => {
    const fade = new PageFade(document.body);
    fade.in();
    fade.out(150, { r: 14, g: 12, b: 10 });
    expect(fade.opacity).toBe(1);
    expect(overlay().style.transition).toBe("opacity 150ms linear");
    expect(overlay().style.background).toContain("rgb(14, 12, 10)");
    expect(overlay().style.pointerEvents).toBe("auto");
  });

  it("does not animate under reduced motion", () => {
    settings.reducedMotion = true;
    const fade = new PageFade(document.body);
    fade.in();
    expect(overlay().style.transition).toBe("none");
    fade.out();
    expect(overlay().style.transition).toBe("none");
  });

  it("is removed with the page", () => {
    new PageFade(document.body).destroy();
    expect(overlay()).toBeNull();
  });
});
