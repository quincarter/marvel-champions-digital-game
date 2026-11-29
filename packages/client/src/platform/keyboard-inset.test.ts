import { describe, expect, it } from "vitest";
import { createKeyboardInset, type KeyboardEnvironment, type VirtualKeyboardLike } from "./keyboard-inset.js";

function fakeEnvironment(over: Partial<KeyboardEnvironment> = {}) {
  const published: number[] = [];
  const viewport = Object.assign(new EventTarget(), { height: 667, offsetTop: 0 });
  const virtualKeyboard: VirtualKeyboardLike & { boundingRect: { height: number } } = Object.assign(new EventTarget(), {
    overlaysContent: false,
    boundingRect: { height: 0 },
  });
  const env: KeyboardEnvironment = {
    innerHeight: 667,
    visualViewport: viewport,
    virtualKeyboard,
    publish: (px) => published.push(px),
    ...over,
  };
  return { env, viewport, virtualKeyboard, published };
}

const report = (px: number): void => (globalThis as unknown as { __mcKeyboard: (px: number) => void }).__mcKeyboard(px);

// The app's report is module state that cannot be unset, so its test runs last.

describe("the keyboard inset store", () => {
  it("hears the VirtualKeyboard geometry that Chrome on Android reports while the viewports stay full height", () => {
    const { env, virtualKeyboard, published } = fakeEnvironment();
    const store = createKeyboardInset(env);
    const heard: number[] = [];
    const off = store.subscribe((px) => heard.push(px));
    expect(virtualKeyboard.overlaysContent).toBe(true);
    virtualKeyboard.boundingRect.height = 300;
    virtualKeyboard.dispatchEvent(new Event("geometrychange"));
    expect(heard).toEqual([300]);
    expect(store.current()).toBe(300);
    virtualKeyboard.boundingRect.height = 0;
    virtualKeyboard.dispatchEvent(new Event("geometrychange"));
    expect(heard).toEqual([300, 0]);
    expect(published).toEqual([300, 0]);
    off();
  });

  it("reads the shrunken visual viewport where the browser ignores the meta (iOS Safari)", () => {
    const { env, viewport } = fakeEnvironment({ virtualKeyboard: null });
    const store = createKeyboardInset(env);
    const heard: number[] = [];
    store.subscribe((px) => heard.push(px));
    viewport.height = 380;
    viewport.dispatchEvent(new Event("resize"));
    expect(heard).toEqual([287]);
  });

  it("stops listening with its last subscriber", () => {
    const { env, virtualKeyboard } = fakeEnvironment();
    const store = createKeyboardInset(env);
    const heard: number[] = [];
    const off = store.subscribe((px) => heard.push(px));
    off();
    virtualKeyboard.boundingRect.height = 300;
    virtualKeyboard.dispatchEvent(new Event("geometrychange"));
    expect(heard).toEqual([]);
  });

  it("is 0 on a browser with no keyboard source at all", () => {
    const { env } = fakeEnvironment({ virtualKeyboard: null, visualViewport: null });
    expect(createKeyboardInset(env).current()).toBe(0);
  });

  it("takes the Android app's report over the others, and says nothing twice for one value", () => {
    const { env } = fakeEnvironment();
    const store = createKeyboardInset(env);
    const heard: number[] = [];
    store.subscribe((px) => heard.push(px));
    report(310);
    report(310);
    expect(heard).toEqual([310]);
  });
});
