// @vitest-environment happy-dom
/**
 * Issue #1679: the keyboard reaches the sheet's chips and still presses its buttons. The real route and key binding.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("phaser", () => {
  class Scene {}
  return { default: { Scene, Scenes: { Events: { SHUTDOWN: "shutdown" } }, Math: {}, Input: { Keyboard: {} } } };
});
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { keyboardHand: "left" } }) }));
// The route draws its ring as the sheet gives it (a DOM ring): the canvas widgets are not loaded.
vi.mock("../../ui/widgets.js", () => ({ McSelectionRing: class {} }));
vi.mock("../../services/overlays.js", () => ({ overlays: {} }));

const { FocusRoute } = await import("../focus-route.js");
const { inspectRouteOptions, inspectStopOrder } = await import("./route.js");
const { installInputDeviceTracking, resetInputDeviceForTests } = await import("../../platform/input-device.js");

const pressed: string[] = [];
const inspected: string[] = [];
const host = { list: 0, primary: "play" as string | null, stepped: [] as number[], sides: 0, cancelled: 0 };

/** A sheet with these stops (document order), and a way to press keys at it. */
function sheet(
  keys: readonly string[],
  rects?: readonly { x: number; y: number; width: number; height: number }[],
  overrides: Partial<ReturnType<typeof inspectRouteOptions>> = {},
) {
  const listeners = new Map<string, ((event: unknown) => void)[]>();
  const events = { on: () => undefined, once: () => undefined, off: () => undefined };
  const scene = {
    events,
    input: {
      enabled: true,
      keyboard: {
        enabled: true,
        on: (name: string, run: (event: unknown) => void) => listeners.set(name, [...(listeners.get(name) ?? []), run]),
        once: () => undefined,
        off: () => undefined,
        addCapture: () => undefined,
        removeCapture: () => undefined,
      },
    },
    sys: { settings: { key: "InspectOverlay" }, game: { events } },
    game: { events, loop: { frame: 1 } },
    time: { now: 0 },
    scene: {
      key: "InspectOverlay",
      manager: { getScenes: () => [], getScene: () => null, isActive: () => false, scenes: [] },
    },
  };
  const route = new FocusRoute(scene as never, {
    ...inspectRouteOptions({
      primary: () => host.primary,
      listLength: () => host.list,
      step: (direction) => host.stepped.push(direction),
      stepSide: () => (host.sides += 1),
      cancel: () => (host.cancelled += 1),
    }),
    ...overrides,
    ring: () => ({ show: () => undefined, hide: () => undefined, destroy: () => undefined }) as never,
  });
  route.set(
    inspectStopOrder(keys),
    new Map(
      keys.map((key, i) => [
        key,
        {
          rect: rects?.[i] ?? { x: 0, y: i * 40, width: 80, height: 30 },
          activate: () => pressed.push(key),
          inspect: () => inspected.push(key),
        },
      ]),
    ),
  );
  const press = (code: string, key = code): void => {
    const event = {
      code,
      key,
      repeat: false,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: () => undefined,
    };
    for (const run of listeners.get("keydown") ?? []) run(event);
  };
  return { route, press };
}

beforeEach(() => {
  pressed.length = 0;
  inspected.length = 0;
  Object.assign(host, { list: 0, primary: "play", stepped: [], sides: 0 });
});

afterEach(() => resetInputDeviceForTests());

// Document order: the panel's Close comes first, then the chips, then the buttons.
const KEYS = ["close", "side", "chip:cardId:40197", "chip:keyword:retaliate", "play", "pay"];

describe("Inspect's focus route", () => {
  test("Enter with nothing focused presses the primary button", () => {
    sheet(KEYS).press("Enter");
    expect(pressed).toEqual(["play"]);
  });

  test("Tab walks the chips and then the buttons, and Enter presses the one focused", () => {
    const { route, press } = sheet(KEYS);
    press("Tab");
    expect(route.focused).toBe("chip:cardId:40197");
    press("Tab");
    press("Tab");
    expect(route.focused).toBe("play");
    press("Enter");
    expect(pressed).toEqual(["play"]);
  });

  test("Left and Right step the cards with a chip focused; Down and Up move focus and do not", () => {
    host.list = 3;
    const { route, press } = sheet(KEYS);
    press("Tab");
    press("ArrowRight");
    press("ArrowLeft");
    expect(host.stepped).toEqual([1, -1]);
    expect(route.focused).toBe("chip:cardId:40197");
    press("ArrowDown");
    press("ArrowUp");
    expect(host.stepped).toEqual([1, -1]);
    expect(route.focused).toBe("chip:cardId:40197");
  });

  test("with a list to step, Down reaches every chip of a row, since Left and Right cannot", () => {
    host.list = 3;
    // Two chips side by side, the button below them.
    const rects = [
      { x: 0, y: 0, width: 80, height: 30 },
      { x: 90, y: 0, width: 80, height: 30 },
      { x: 0, y: 60, width: 80, height: 30 },
    ];
    const { route, press } = sheet(["chip:cardId:40191b", "chip:cardId:40197", "play"], rects);
    press("ArrowDown");
    press("ArrowDown");
    expect(route.focused).toBe("chip:cardId:40197");
  });

  test("Escape backs out through the sheet's own cancel", () => {
    const before = host.cancelled;
    sheet(KEYS).press("Escape");
    expect(host.cancelled).toBe(before + 1);
  });

  test("E steps the side", () => {
    sheet(KEYS).press("KeyE", "e");
    expect(host.sides).toBe(1);
  });

  test("a hand card with no chips reaches its buttons first", () => {
    const { route, press } = sheet(["close", "play", "pay"]);
    press("Tab");
    expect(route.focused).toBe("play");
  });

  test("a card with no chips and no buttons lands on Close", () => {
    host.primary = null;
    const { route, press } = sheet(["close"]);
    press("ArrowDown");
    expect(route.focused).toBe("close");
    press("Enter");
    expect(pressed).toEqual(["close"]);
  });

  test("the Inspect key turns the card over at the first press after the mouse hid the ring; Enter still does not", async () => {
    installInputDeviceTracking();
    const { route, press } = sheet(KEYS);
    route.focusKey("side");
    window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: 40, clientY: 40 }));
    // The route hears of the mouse a turn later.
    await new Promise((resolve) => setTimeout(resolve, 0));
    press("KeyE", "e");
    expect(host.sides).toBe(1);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", code: "KeyE" }));
    window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: 80, clientY: 80 }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    press("Enter");
    expect(pressed).toEqual([]);
  });

  test("a focused card the player cannot see is not inspected: the first press only brings the ring back", async () => {
    installInputDeviceTracking();
    const onInspect = vi.fn(() => false);
    const { route, press } = sheet(KEYS, undefined, { onInspect });
    route.focusKey("play");
    window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: 120, clientY: 120 }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    press("KeyE", "e");
    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(inspected).toEqual([]);
    press("KeyE", "e");
    expect(inspected).toEqual(["play"]);
  });
});
