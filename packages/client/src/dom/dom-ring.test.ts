// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { domFocusRing, NATIVE_OUTLINE_WIDTH } from "./dom-ring.js";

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

describe("domFocusRing owns the one visible ring", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const width = (): string => document.getElementById("mc-ui")!.style.getPropertyValue(NATIVE_OUTLINE_WIDTH);

  it("turns the native focus outlines off while a ring is drawn and back on when it is not", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    const ring = domFocusRing(scene, undefined);
    ring.show(rect, "static", false);
    expect(width()).toBe("0px");
    ring.hide();
    expect(width()).toBe("");
  });

  it("leaves them on for a ring that is not drawn (its scene covered), and never moves real focus", () => {
    const camera = { fadeAlpha: 0, fading: false };
    const { scene } = fakeScene(camera);
    // A scene above that is drawn and not an overlay covers this one: its ring is not shown.
    (scene.game.scene.scenes as unknown as { sys: unknown }[]).push({
      sys: { settings: { key: "Above", visible: true }, isActive: () => true, isPaused: () => false },
    });
    const ring = domFocusRing(scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const host = document.createElement("div");
    const inner = host.attachShadow({ mode: "open" });
    const button = document.createElement("button");
    inner.append(button);
    const field = document.createElement("input");
    field.type = "checkbox";
    layer.append(host, field);
    button.focus();
    expect(inner.activeElement).toBe(button);
    ring.show(rect, "static", false);
    expect(width()).toBe("");
    // Real focus stays where the browser (or a screen reader) put it, nested shadow roots included.
    expect(document.activeElement).toBe(host);
    expect(inner.activeElement).toBe(button);
    field.focus();
    ring.show(rect, "static", false);
    expect(document.activeElement).toBe(field);
    ring.destroy?.();
  });
});
