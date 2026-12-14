import { afterEach, describe, expect, test, vi } from "vitest";
import type Phaser from "phaser";
import { GAMEPAD_BUTTON, gamepadIntentFor } from "../../view/gamepad.js";
import { claimPadButtons, releasePadButtons } from "../../view/pad-claim.js";
import { bindGamepad, type IntentBinding } from "./input.js";

vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { padGlyphFamily: "auto", nintendoLayout: false } }),
}));

interface FakeButton {
  index: number;
  pressed: boolean;
  value: number;
}

/** A standard pad as Phaser's gamepad plugin wraps it, with the scene's down / up events and per-frame update. */
function bind(sceneKey: string) {
  const buttons: FakeButton[] = Array.from({ length: 16 }, (_, index) => ({ index, pressed: false, value: 0 }));
  const pad = {
    id: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
    index: 0,
    connected: true,
    pad: { mapping: "standard" },
    buttons,
    axes: [0, 0, 0, 0].map((value) => ({ getValue: () => value })),
  };
  const down: Array<(pad: unknown, button: FakeButton) => void> = [];
  const frame: Array<(time: number, delta: number) => void> = [];
  const scene = {
    time: { now: 0 },
    events: {
      on: (name: string, fn: (time: number, delta: number) => void) => name === "update" && frame.push(fn),
      once: () => undefined,
      off: () => undefined,
    },
    game: { loop: { frame: 0 }, events: { on: () => undefined, off: () => undefined } },
    input: {
      enabled: true,
      keyboard: { enabled: true },
      gamepad: {
        gamepads: [pad],
        on: (name: string, fn: (pad: unknown, button: FakeButton) => void) => name === "down" && down.push(fn),
      },
    },
    scene: { key: sceneKey, manager: { isActive: () => false, getScene: () => null } },
  } as unknown as Phaser.Scene;
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/131.0.0.0", getGamepads: () => [] });
  const onIntent = vi.fn();
  const binding: IntentBinding = { blocked: () => false, onIntent, onScroll: vi.fn() };
  bindGamepad(scene, binding);
  let now = 0;
  const step = (): void => {
    now += 16;
    (scene as unknown as { game: { loop: { frame: number } } }).game.loop.frame += 1;
    frame.forEach((fn) => fn(now, 16));
  };
  step();
  return {
    onIntent,
    press(index: number): void {
      const button = buttons[index]!;
      button.pressed = true;
      button.value = 1;
      down.forEach((fn) => fn(pad, button));
    },
  };
}

afterEach(() => {
  releasePadButtons("RoomReadyToast");
  vi.unstubAllGlobals();
});

describe("a pad button another scene has claimed", () => {
  test("is not this scene's intent, while the claiming scene's own binding still gets it", () => {
    claimPadButtons("RoomReadyToast", [GAMEPAD_BUTTON.a]);
    const other = bind("board");
    other.press(GAMEPAD_BUTTON.a);
    expect(other.onIntent).not.toHaveBeenCalled();
    const owner = bind("RoomReadyToast");
    owner.press(GAMEPAD_BUTTON.a);
    expect(owner.onIntent).toHaveBeenCalledWith(gamepadIntentFor(GAMEPAD_BUTTON.a));
  });

  test("goes back to its usual meaning once the claim is released", () => {
    claimPadButtons("RoomReadyToast", [GAMEPAD_BUTTON.a]);
    releasePadButtons("RoomReadyToast");
    const h = bind("board");
    h.press(GAMEPAD_BUTTON.a);
    expect(h.onIntent).toHaveBeenCalledWith(gamepadIntentFor(GAMEPAD_BUTTON.a));
  });
});
