// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { domFocusRing } from "./dom-ring.js";

type Handler = () => void;

function fakeScene(camera: { fadeAlpha: number; fading: boolean }) {
  const handlers = new Map<string, Handler[]>();
  const events = {
    on: (name: string, fn: Handler, ctx: unknown) => {
      const list = handlers.get(name) ?? [];
      list.push(fn.bind(ctx));
      handlers.set(name, list);
    },
    once: () => {},
    off: () => {},
  };
  const settings = { key: "Credits", visible: true };
  const sys = { settings, isActive: () => true, isPaused: () => false };
  const scene = {
    events,
    sys,
    game: { scene: { scenes: [{ sys }] } },
    cameras: {
      main: {
        alpha: 1,
        get fadeEffect() {
          return { isRunning: camera.fading, isComplete: false, alpha: camera.fadeAlpha };
        },
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, emit: (name: string) => handlers.get(name)?.forEach((fn) => fn()) };
}

const rect = { x: 10, y: 20, width: 100, height: 40 };

describe("domFocusRing pulse and camera fade", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("keeps the camera opacity on the wrapper and pulses only the inner element", () => {
    const camera = { fadeAlpha: 0, fading: false };
    const { scene, emit } = fakeScene(camera);
    const ring = domFocusRing(scene, undefined);
    ring.show(rect, "pulse", false);
    const wrapper = document.querySelector<HTMLElement>(".mc-focus-ring")!;
    const inner = wrapper.firstElementChild as HTMLElement;
    expect(inner.style.animation).toContain("mc-ring-pulse");
    expect(wrapper.style.animation).toBe("");
    expect(wrapper.style.opacity).toBe("1");

    camera.fading = true;
    camera.fadeAlpha = 0.6;
    emit("postupdate");
    expect(wrapper.style.opacity).toBe("0.4");
    expect(inner.style.opacity).toBe("");
    camera.fadeAlpha = 1;
    emit("postupdate");
    expect(wrapper.style.opacity).toBe("0");
    expect(inner.style.animation).toContain("mc-ring-pulse");
  });

  it("does not pulse under reduced motion, and the wrapper still fades", () => {
    const camera = { fadeAlpha: 0.5, fading: true };
    const { scene } = fakeScene(camera);
    const ring = domFocusRing(scene, undefined);
    ring.show(rect, "pulse", true);
    const wrapper = document.querySelector<HTMLElement>(".mc-focus-ring")!;
    const inner = wrapper.firstElementChild as HTMLElement;
    expect(inner.style.animation).toBe("none");
    expect(wrapper.style.opacity).toBe("0.5");
  });
});

describe("domFocusRing under a pop-up", () => {
  it("hides while a DOM pop-up above takes the panel's input, and returns when it closes", async () => {
    document.body.innerHTML = "";
    const { DomRegion } = await import("./dom-region.js");
    const handlers = new Map<string, (() => void)[]>();
    const on = (name: string, fn: () => void, ctx: unknown): void =>
      void handlers.set(name, [...(handlers.get(name) ?? []), fn.bind(ctx)]);
    const popSys = { settings: { key: "Pop", visible: true }, isActive: () => true, isPaused: () => false };
    const baseSys = { settings: { key: "Base", visible: true }, isActive: () => true, isPaused: () => false };
    const game = { scene: { scenes: [{ sys: baseSys }, { sys: popSys }] } };
    const events = { on, once: () => {}, off: () => {} };
    const base = { events, sys: baseSys, game, cameras: { main: { alpha: 1 } } } as unknown as Phaser.Scene;
    const pop = {
      events,
      sys: popSys,
      game,
      cameras: { main: { alpha: 1 } },
      input: { enabled: true },
    } as unknown as Phaser.Scene;
    const ring = domFocusRing(base, undefined);
    ring.show(rect, "static", true);
    const wrapper = document.querySelector<HTMLElement>(".mc-focus-ring")!;
    popSys.isActive = () => false;
    const region = new DomRegion(
      pop,
      document.createElement("div"),
      { x: 0, y: 0, width: 10, height: 10 },
      { overlay: true },
    );
    handlers.get("postupdate")?.forEach((fn) => fn());
    expect(wrapper.style.display).toBe("block");
    popSys.isActive = () => true;
    handlers.get("postupdate")?.forEach((fn) => fn());
    expect(wrapper.style.display).toBe("none");
    popSys.isActive = () => false;
    handlers.get("postupdate")?.forEach((fn) => fn());
    expect(wrapper.style.display).toBe("block");
    region.destroy();
  });
});

describe("domFocusRing and the browser's own focus", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("lets go of a control the browser still focuses, so only the route's ring shows", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    const ring = domFocusRing(scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const button = document.createElement("button");
    const field = document.createElement("input");
    layer.append(button, field);
    button.focus();
    expect(document.activeElement).toBe(button);
    ring.show(rect, "static", false);
    expect(document.activeElement).not.toBe(button);
    // A text field being typed into keeps its focus.
    field.focus();
    ring.show(rect, "static", false);
    expect(document.activeElement).toBe(field);
  });
});
