// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { domFocusRing, ROUTE_RING_ATTRIBUTE } from "./dom-ring.js";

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

describe("domFocusRing marks only the control it frames", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  /** A panel control with a button in its shadow root, as every `mc-*` control is. */
  function control(layer: HTMLElement): { host: HTMLElement; button: HTMLButtonElement } {
    const host = document.createElement("div");
    const button = document.createElement("button");
    host.attachShadow({ mode: "open" }).append(button);
    layer.append(host);
    return { host, button };
  }
  const marked = (el: Element): boolean => el.hasAttribute(ROUTE_RING_ATTRIBUTE);

  it("marks the focused control inside the ringed target, leaves focus where it is, and clears it on hide and destroy", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    const ring = domFocusRing(scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const { host, button } = control(layer);
    button.focus();
    ring.show(rect, "static", false, host);
    expect(marked(button)).toBe(true);
    expect(host.shadowRoot!.activeElement).toBe(button);
    ring.show({ ...rect, x: 40 }, "static", false, host);
    expect(marked(button)).toBe(true);
    expect(host.shadowRoot!.activeElement).toBe(button);
    ring.hide();
    expect(marked(button)).toBe(false);
    expect(host.shadowRoot!.activeElement).toBe(button);
    ring.show(rect, "static", false, host);
    expect(marked(button)).toBe(true);
    ring.destroy();
    expect(marked(button)).toBe(false);
  });

  it("ring on A, DOM focus on B: B keeps its own outline (it is not marked) and keeps focus", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    const ring = domFocusRing(scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const a = control(layer);
    const b = control(layer);
    b.button.focus();
    ring.show(rect, "static", false, a.host);
    expect(marked(b.button)).toBe(false);
    expect(b.host.shadowRoot!.activeElement).toBe(b.button);
    // Focus moves to A: it is now the ring's control and is marked; B is not touched.
    a.button.focus();
    ring.show(rect, "static", false, a.host);
    expect(marked(a.button)).toBe(true);
    expect(marked(b.button)).toBe(false);
  });

  it("never marks or moves a text field, and a focusout unmarks", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    const ring = domFocusRing(scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const field = document.createElement("input");
    const box = document.createElement("input");
    box.type = "checkbox";
    layer.append(field, box);
    field.focus();
    ring.show(rect, "static", false, field);
    expect(marked(field)).toBe(false);
    expect(document.activeElement).toBe(field);
    const { host, button } = control(layer);
    button.focus();
    ring.show(rect, "static", false, host);
    expect(marked(button)).toBe(true);
    // Focus leaving the control (here, a blur that the target hears) unmarks it; coming back marks it again.
    button.blur();
    host.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
    expect(marked(button)).toBe(false);
    button.focus();
    host.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
    expect(marked(button)).toBe(true);
  });

  it("marks nothing for a ring whose scene is covered", () => {
    const { scene } = fakeScene({ fadeAlpha: 0, fading: false });
    (scene.game.scene.scenes as unknown as { sys: unknown }[]).push({
      sys: { settings: { key: "Above", visible: true }, isActive: () => true, isPaused: () => false },
    });
    const ring = domFocusRing(scene, undefined);
    const { host, button } = control(document.getElementById("mc-ui")!);
    button.focus();
    ring.show(rect, "static", false, host);
    expect(marked(button)).toBe(false);
  });

  it("writes only where the ring starts or stops counting, and a ring faded to nothing stops counting", () => {
    const camera = { fadeAlpha: 0, fading: false };
    const { scene, emit } = fakeScene(camera);
    const ring = domFocusRing(scene, undefined);
    const { host, button } = control(document.getElementById("mc-ui")!);
    button.focus();
    ring.show(rect, "static", false, host);
    const set = vi.spyOn(button, "setAttribute");
    const remove = vi.spyOn(button, "removeAttribute");
    for (let frame = 0; frame < 30; frame += 1) emit("postupdate");
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    camera.fading = true;
    camera.fadeAlpha = 1;
    emit("postupdate");
    expect(marked(button)).toBe(false);
    for (let frame = 0; frame < 30; frame += 1) emit("postupdate");
    expect(remove).toHaveBeenCalledTimes(1);
    camera.fading = false;
    emit("postupdate");
    expect(marked(button)).toBe(true);
  });

  it("two rings each mark their own control; hiding or destroying one leaves the other's mark", () => {
    const first = fakeScene({ fadeAlpha: 0, fading: false });
    const second = fakeScene({ fadeAlpha: 0, fading: false });
    const ringA = domFocusRing(first.scene, undefined);
    const ringB = domFocusRing(second.scene, undefined);
    const layer = document.getElementById("mc-ui")!;
    const a = control(layer);
    const b = control(layer);
    a.button.focus();
    ringA.show(rect, "static", false, a.host);
    expect(marked(a.button)).toBe(true);
    b.button.focus();
    ringB.show(rect, "static", false, b.host);
    expect(marked(b.button)).toBe(true);
    ringA.hide();
    expect(marked(a.button)).toBe(false);
    expect(marked(b.button)).toBe(true);
    ringB.destroy();
    expect(marked(b.button)).toBe(false);
  });
});
