// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMEPAD_BUTTON } from "../../view/gamepad.js";
import { ZOOM_HOLD_MS } from "../../view/inspect-hold.js";
import { FocusRingView } from "./focus-ring.js";
import { FocusService, type FocusHandlers } from "./focus-service.js";
import { PAD_POLL_MS } from "./pad-poll.js";

/**
 * A held Inspect (Y) on a routed page belongs to the page that took its press and to the pad and button that pressed it
 * (#1115 review): a restart of the route, a modal over the page, another pad, an unplugged pad or the system button never
 * let it zoom, inspect or close on anything but its own page, and never leave it stuck.
 */
vi.mock("../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { padGlyphFamily: "auto", nintendoLayout: false } }),
}));

interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  buttons: { pressed: boolean }[];
  axes: number[];
}
const makePad = (index: number): FakePad => ({
  id: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
  index,
  connected: true,
  mapping: "standard",
  buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  axes: [0, 0, 0, 0],
});

/** A page: one card stop that inspects, and the zoom split. */
function page(name: string, s: FocusService, log: string[], blocked: () => boolean = () => false) {
  const el = document.createElement("button");
  el.id = "card";
  document.body.append(el);
  const owner = { name };
  const handlers: FocusHandlers = {
    blocked,
    onInspectZoom: (zooming) => log.push(`${name} zoom ${zooming}`),
  };
  const register = () =>
    s.register(owner, [{ id: "card", element: el, inspect: () => log.push(`${name} inspect`) }], handlers);
  register();
  return { owner, register };
}

function rig() {
  const pads: FakePad[] = [];
  const listeners = new Map<string, (event?: unknown) => void>();
  const win = {
    addEventListener: (type: string, fn: (event?: unknown) => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
    clearInterval: (id: number) => clearInterval(id),
    navigator: { getGamepads: () => pads },
  } as unknown as Window;
  const s = new FocusService(new FocusRingView());
  const log: string[] = [];
  const connect = (pad: FakePad): void => {
    pads.push(pad);
    listeners.get("gamepadconnected")?.();
  };
  const unplug = (pad: FakePad): void => {
    pads.splice(pads.indexOf(pad), 1);
    listeners.get("gamepaddisconnected")?.({ gamepad: { index: pad.index } });
  };
  const set = (pad: FakePad, button: number, down: boolean): void => {
    pad.buttons[button]!.pressed = down;
    vi.advanceTimersByTime(PAD_POLL_MS);
  };
  const wait = (ms: number): void => void vi.advanceTimersByTime(ms);
  return { s, win, log, connect, unplug, set, wait };
}

const Y = GAMEPAD_BUTTON.y;
let detach: () => void = () => undefined;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  detach();
  vi.useRealTimers();
  document.body.replaceChildren();
});

function ready() {
  const r = rig();
  const pad0 = makePad(0);
  r.connect(pad0);
  detach = r.s.attach(r.win);
  r.wait(PAD_POLL_MS);
  return { ...r, pad0 };
}

describe("a held Inspect across the page's own life", () => {
  it("a tap pressed on a page that restarts goes nowhere on the new visit", () => {
    const r = ready();
    const a = page("A", r.s, r.log);
    r.s.focus("card");
    r.set(r.pad0, Y, true);
    // The route restarts: the new visit's page registers, then the old one leaves; the new page focuses its own card.
    const b = page("B", r.s, r.log);
    r.s.unregister(a.owner);
    r.s.focus("card");
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual([]);
    expect(b.owner).toBeDefined();
  });

  it("a hold on a page that leaves before the zoom never zooms the next visit, and one already zoomed closes on its own page", () => {
    const r = ready();
    const a = page("A", r.s, r.log);
    r.s.focus("card");
    r.set(r.pad0, Y, true);
    r.s.unregister(a.owner);
    page("B", r.s, r.log);
    r.s.focus("card");
    r.wait(ZOOM_HOLD_MS + 20);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual([]);

    const c = page("C", r.s, r.log);
    r.s.focus("card");
    r.set(r.pad0, Y, true);
    r.wait(ZOOM_HOLD_MS + 20);
    expect(r.log).toEqual(["C zoom true"]);
    r.s.unregister(c.owner);
    expect(r.log).toEqual(["C zoom true", "C zoom false"]);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual(["C zoom true", "C zoom false"]);
  });

  it("a modal that opens and closes again before the release drops a tap and a hold", () => {
    const r = ready();
    let modal = false;
    page("A", r.s, r.log, () => modal);
    r.s.focus("card");
    r.set(r.pad0, Y, true);
    modal = true;
    r.wait(PAD_POLL_MS * 2);
    modal = false;
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual([]);

    r.set(r.pad0, Y, true);
    modal = true;
    r.wait(PAD_POLL_MS * 2);
    modal = false;
    r.wait(ZOOM_HOLD_MS + 20);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual([]);

    // A modal over a zoom closes it at once; with the modal gone a fresh tap inspects as ever.
    r.set(r.pad0, Y, true);
    r.wait(ZOOM_HOLD_MS + 20);
    modal = true;
    r.wait(PAD_POLL_MS * 2);
    expect(r.log).toEqual(["A zoom true", "A zoom false"]);
    modal = false;
    r.set(r.pad0, Y, false);
    // The pad stays deaf a moment past the modal (the press guard's grace), as it always has.
    r.wait(200);
    r.set(r.pad0, Y, true);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual(["A zoom true", "A zoom false", "A inspect"]);
  });
});

describe("a held Inspect across pads", () => {
  it("another pad's press and release, or a Y it held on connect, never end the first pad's zoom", () => {
    const r = ready();
    page("A", r.s, r.log);
    r.s.focus("card");
    const pad1 = makePad(1);
    pad1.buttons[Y]!.pressed = true;
    r.connect(pad1);
    r.wait(PAD_POLL_MS);
    r.set(r.pad0, Y, true);
    r.wait(ZOOM_HOLD_MS + 20);
    expect(r.log).toEqual(["A zoom true"]);
    r.set(pad1, Y, false);
    r.set(pad1, Y, true);
    r.set(pad1, Y, false);
    expect(r.log).toEqual(["A zoom true"]);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual(["A zoom true", "A zoom false"]);
  });

  it("unplugging the pad mid-tap or mid-zoom drops the gesture, and the next press works", () => {
    const r = ready();
    page("A", r.s, r.log);
    r.s.focus("card");
    const pad1 = makePad(1);
    r.connect(pad1);
    r.set(r.pad0, Y, true);
    r.unplug(r.pad0);
    r.wait(ZOOM_HOLD_MS + 20);
    expect(r.log).toEqual([]);
    r.set(pad1, Y, true);
    r.set(pad1, Y, false);
    expect(r.log).toEqual(["A inspect"]);

    r.set(pad1, Y, true);
    r.wait(ZOOM_HOLD_MS + 20);
    r.unplug(pad1);
    expect(r.log).toEqual(["A inspect", "A zoom true", "A zoom false"]);
  });

  it("the system button while Y is held drops the gesture, and Y's release under it does not inspect", () => {
    const r = ready();
    page("A", r.s, r.log);
    r.s.focus("card");
    r.set(r.pad0, Y, true);
    r.set(r.pad0, GAMEPAD_BUTTON.home, true);
    r.set(r.pad0, Y, false);
    r.set(r.pad0, GAMEPAD_BUTTON.home, false);
    r.wait(ZOOM_HOLD_MS + 20);
    expect(r.log).toEqual([]);

    r.set(r.pad0, Y, true);
    r.wait(ZOOM_HOLD_MS + 20);
    r.set(r.pad0, GAMEPAD_BUTTON.home, true);
    expect(r.log).toEqual(["A zoom true", "A zoom false"]);
    r.set(r.pad0, Y, false);
    r.set(r.pad0, GAMEPAD_BUTTON.home, false);
    r.set(r.pad0, Y, true);
    r.set(r.pad0, Y, false);
    expect(r.log).toEqual(["A zoom true", "A zoom false", "A inspect"]);
  });
});
