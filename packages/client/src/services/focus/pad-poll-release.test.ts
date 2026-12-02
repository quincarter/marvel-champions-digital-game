import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMEPAD_BUTTON } from "../../view/gamepad.js";
import { pollPad, PAD_POLL_MS } from "./pad-poll.js";

vi.mock("../../platform/input-device.js", () => ({ notePadInput: () => undefined }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { padGlyphFamily: "auto", nintendoLayout: false } }),
}));

const pad = {
  id: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
  index: 0,
  connected: true,
  mapping: "standard",
  buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  axes: [0, 0, 0, 0],
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("pollPad's releases", () => {
  it("tells a released button as the intent its press was, even while the pad is held (a held Y ends its zoom)", () => {
    let held = false;
    const released: string[] = [];
    const stop = pollPad(
      {
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
        clearInterval: (id: number) => clearInterval(id),
        navigator: { getGamepads: () => [pad] },
      } as never,
      { held: () => held, onIntent: () => undefined, onRelease: (intent) => released.push(intent) },
    );
    vi.advanceTimersByTime(PAD_POLL_MS);
    pad.buttons[GAMEPAD_BUTTON.y]!.pressed = true;
    vi.advanceTimersByTime(PAD_POLL_MS * 3);
    expect(released).toEqual([]);
    held = true;
    pad.buttons[GAMEPAD_BUTTON.y]!.pressed = false;
    vi.advanceTimersByTime(PAD_POLL_MS);
    expect(released).toEqual(["inspect"]);
    stop();
  });
});
