import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMEPAD_BUTTON } from "../../view/gamepad.js";
import { claimPadButtons, releasePadButtons } from "../../view/pad-claim.js";
import { pollPad, PAD_POLL_MS } from "./pad-poll.js";

const input = vi.hoisted(() => ({ noted: 0, nintendoLayout: false }));
vi.mock("../../platform/input-device.js", () => ({ notePadInput: () => void input.noted++ }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { padGlyphFamily: "auto", nintendoLayout: input.nintendoLayout } }),
}));

interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  buttons: { pressed: boolean }[];
  axes: number[];
}
const makePad = (index = 0, id = "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)"): FakePad => ({
  id,
  index,
  connected: true,
  mapping: "standard",
  buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  axes: [0, 0, 0, 0],
});

function rig(pads: FakePad[], held = () => false) {
  const listeners = new Map<string, () => void>();
  const win = {
    addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
    clearInterval: (id: number) => clearInterval(id),
    navigator: { getGamepads: () => pads },
  } as never;
  const intents: string[] = [];
  const sticks: [number, number][] = [];
  const stop = pollPad(win, {
    held,
    onIntent: (intent) => intents.push(intent),
    onStick: (dx, dy) => sticks.push([dx, dy]),
    now: () => Date.now(),
  });
  const tick = (ms = PAD_POLL_MS): void => void vi.advanceTimersByTime(ms);
  return { intents, sticks, stop, tick, listeners };
}

beforeEach(() => {
  vi.useFakeTimers();
  input.noted = 0;
  input.nintendoLayout = false;
});
afterEach(() => vi.useRealTimers());

describe("pollPad", () => {
  it("fires a new press as its intent, once, and notes the pad as the input in use", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    r.tick();
    expect(r.intents).toEqual(["activate"]);
    expect(input.noted).toBeGreaterThan(0);
    r.stop();
  });

  it("leaves a button another scene has claimed to that scene, and fires it again once released", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    claimPadButtons("RoomReadyToast", [GAMEPAD_BUTTON.a]);
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    r.tick();
    expect(r.intents).toEqual([]);
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = false;
    r.tick();
    releasePadButtons("RoomReadyToast");
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual(["activate"]);
    r.stop();
  });

  it("does not fire a button already down when the pad is first seen", () => {
    const pad = makePad();
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    const r = rig([pad]);
    r.tick(100);
    expect(r.intents).toEqual([]);
    r.stop();
  });

  it("swaps A and B on a Nintendo pad", () => {
    input.nintendoLayout = true;
    const pad = makePad(0, "Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)");
    const r = rig([pad]);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual(["cancel"]);
    r.stop();
  });

  it("ignores a pad whose layout is not standard", () => {
    const pad = makePad();
    pad.mapping = "";
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120" });
    const r = rig([pad]);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual([]);
    r.stop();
    vi.unstubAllGlobals();
  });

  it("holds everything during a system chord", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.home]!.pressed = true;
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick(100);
    expect(r.intents).toEqual([]);
    r.stop();
  });

  it("fires nothing while held, and a button pressed under the owner is not fired when it is let go of", () => {
    const pad = makePad();
    let held = true;
    const r = rig([pad], () => held);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    held = false;
    r.tick();
    expect(r.intents).toEqual([]);
    // Released, then a fresh press goes through.
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = false;
    r.tick(100);
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual(["activate"]);
    r.stop();
  });

  it("reads the owner again for each press: LT after an A that opened an overlay in the same read is not fired", () => {
    const pad = makePad();
    let held = false;
    const triggers: string[] = [];
    const intents: string[] = [];
    const win = {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
      clearInterval: (id: number) => clearInterval(id),
      navigator: { getGamepads: () => [pad] },
    } as never;
    const stop = pollPad(win, {
      held: () => held,
      onIntent: (intent) => {
        intents.push(intent);
        // A opens something that owns the pad from now on.
        held = true;
      },
      onTrigger: (trigger) => triggers.push(trigger),
      now: () => Date.now(),
    });
    vi.advanceTimersByTime(PAD_POLL_MS);
    pad.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
    pad.buttons[GAMEPAD_BUTTON.l2]!.pressed = true;
    vi.advanceTimersByTime(PAD_POLL_MS);
    expect(intents).toEqual(["activate"]);
    expect(triggers).toEqual([]);
    stop();
  });

  it("walks from the D-pad, repeating a held direction after the first wait, and stops when it is let go", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.dpadDown]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual(["down"]);
    r.tick(300);
    expect(r.intents).toEqual(["down"]);
    r.tick(150);
    expect(r.intents.length).toBeGreaterThanOrEqual(2);
    const count = r.intents.length;
    pad.buttons[GAMEPAD_BUTTON.dpadDown]!.pressed = false;
    r.tick(500);
    expect(r.intents.length).toBe(count);
    r.stop();
  });

  it("does not repeat a direction that was held when the page was released", () => {
    const pad = makePad();
    let held = true;
    const r = rig([pad], () => held);
    r.tick();
    pad.buttons[GAMEPAD_BUTTON.dpadLeft]!.pressed = true;
    r.tick(200);
    held = false;
    r.tick(1000);
    expect(r.intents).toEqual([]);
    r.stop();
  });

  it("walks from the left stick", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    pad.axes[0] = 0.9;
    r.tick();
    expect(r.intents[0]).toBe("right");
    r.stop();
  });

  it("scrolls from the right stick on a standard pad", () => {
    const pad = makePad();
    const r = rig([pad]);
    r.tick();
    pad.axes[3] = 1;
    r.tick(PAD_POLL_MS);
    expect(r.sticks.length).toBeGreaterThan(0);
    expect(r.sticks[0]![1]).toBeGreaterThan(0);
    r.stop();
  });

  it("reads every pad: a press on the second works", () => {
    const first = makePad(0);
    const second = makePad(1);
    const r = rig([first, second]);
    r.tick();
    second.buttons[GAMEPAD_BUTTON.b]!.pressed = true;
    r.tick();
    expect(r.intents).toEqual(["cancel"]);
    r.stop();
  });

  describe("a pad unplugged among others", () => {
    const unplug = (r: ReturnType<typeof rig>, pad: FakePad): void => {
      pad.connected = false;
      (r.listeners.get("gamepaddisconnected") as (event: unknown) => void)({ gamepad: pad });
    };

    it("keeps reading the survivor, and its held button does not fire again", () => {
      const first = makePad(0);
      const second = makePad(1);
      const r = rig([first, second]);
      r.tick();
      second.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
      r.tick();
      expect(r.intents).toEqual(["activate"]);
      unplug(r, first);
      expect(vi.getTimerCount()).toBe(1);
      r.tick(100);
      // Still held, not a new press.
      expect(r.intents).toEqual(["activate"]);
      second.buttons[GAMEPAD_BUTTON.b]!.pressed = true;
      r.tick();
      expect(r.intents).toEqual(["activate", "cancel"]);
      r.stop();
    });

    it("stops the timer only when the last pad leaves", () => {
      const first = makePad(0);
      const second = makePad(1);
      const r = rig([first, second]);
      unplug(r, first);
      expect(vi.getTimerCount()).toBe(1);
      unplug(r, second);
      expect(vi.getTimerCount()).toBe(0);
      r.stop();
    });

    it("seeds a replacement at a reused index fresh: a button it holds on connect is not a press", () => {
      const pads = [makePad(0), makePad(1)];
      const r = rig(pads);
      r.tick();
      unplug(r, pads[0]!);
      const replacement = makePad(0);
      replacement.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
      pads[0] = replacement;
      r.listeners.get("gamepadconnected")?.();
      r.tick(100);
      expect(r.intents).toEqual([]);
      // A press after that goes through.
      replacement.buttons[GAMEPAD_BUTTON.a]!.pressed = false;
      r.tick();
      replacement.buttons[GAMEPAD_BUTTON.a]!.pressed = true;
      r.tick();
      expect(r.intents).toEqual(["activate"]);
      r.stop();
    });
  });

  it("starts no timer with no pad,starts one on connect, and none is left after stop", () => {
    const pads: FakePad[] = [];
    const r = rig(pads);
    expect(vi.getTimerCount()).toBe(0);
    pads.push(makePad());
    r.listeners.get("gamepadconnected")?.();
    expect(vi.getTimerCount()).toBe(1);
    r.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
