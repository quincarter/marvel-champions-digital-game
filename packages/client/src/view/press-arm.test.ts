import { describe, expect, it } from "vitest";
import { isTouchEcho, ownsPress, PressArm, TapTracker, TAP_SLOP_PX } from "./press-arm.js";

describe("PressArm", () => {
  it("does not count a bare pointer-up as a click", () => {
    // The exact bug: a control that appears mid-gesture (the Inspect sheet's
    // primary button, drawn under the pointer that opened the sheet) sees
    // the release of that gesture with no matching down.
    const arm = new PressArm();
    expect(arm.up()).toBe(false);
  });

  it("counts a down followed by an up as a click", () => {
    const arm = new PressArm();
    arm.down();
    expect(arm.up()).toBe(true);
  });

  it("only counts the click once — a second up with no new down is not a click", () => {
    const arm = new PressArm();
    arm.down();
    expect(arm.up()).toBe(true);
    expect(arm.up()).toBe(false);
  });

  it("cancel() (the press left the control) drops the pending down", () => {
    const arm = new PressArm();
    arm.down();
    arm.cancel();
    expect(arm.up()).toBe(false);
  });

  it("a fresh down after a cancel can still click", () => {
    const arm = new PressArm();
    arm.down();
    arm.cancel();
    arm.down();
    expect(arm.up()).toBe(true);
  });

  it("a second down before an up does not create two clicks", () => {
    const arm = new PressArm();
    arm.down();
    arm.down();
    expect(arm.up()).toBe(true);
    expect(arm.up()).toBe(false);
  });

  it("models the sheet-open sequence: down elsewhere, then up lands on a freshly-created button", () => {
    // The opening gesture's pointerdown happened on a different game object
    // (the hand card), so this control's own PressArm never saw a down().
    const openingGestureButton = new PressArm();
    expect(openingGestureButton.up()).toBe(false);
    // A later, deliberate click on the same button works normally.
    openingGestureButton.down();
    expect(openingGestureButton.up()).toBe(true);
  });
});

describe("PressArm tap slop", () => {
  it("counts a press that barely moves as a tap", () => {
    const arm = new PressArm();
    arm.down(100, 200);
    expect(arm.up(104, 206)).toBe(true);
  });

  it("does not count a scroll that starts and lifts on the same control as a tap", () => {
    // The reported bug: a thumb scrolling the scenario roster lifted over the phone's Scenario stages bar.
    const arm = new PressArm();
    arm.down(200, 400);
    expect(arm.up(200, 400 + TAP_SLOP_PX + 1)).toBe(false);
  });

  it("still requires the down half when positions are passed", () => {
    const arm = new PressArm();
    expect(arm.up(10, 10)).toBe(false);
  });

  it("forgets the press position once the press is consumed", () => {
    const arm = new PressArm();
    arm.down(0, 0);
    arm.up(0, 0);
    arm.down();
    expect(arm.up(500, 500)).toBe(true);
  });
});

describe("isTouchEcho", () => {
  const caps = { firesTouchEvents: true };
  it("is true for a mouse press a touch screen sent", () => {
    expect(isTouchEcho({ type: "mousedown", sourceCapabilities: caps })).toBe(true);
  });

  it("is false for a real mouse, a touch itself, and nothing", () => {
    expect(isTouchEcho({ type: "mousedown", sourceCapabilities: { firesTouchEvents: false } })).toBe(false);
    expect(isTouchEcho({ type: "touchstart", sourceCapabilities: caps })).toBe(false);
    expect(isTouchEcho({ type: "mousedown" })).toBe(false);
    expect(isTouchEcho(null)).toBe(false);
  });
});

describe("ownsPress", () => {
  const shield = { registered: false, shield: [4] };
  it("leaves a press on a shield to the control drawn over it, whose zone Phaser cannot hit yet", () => {
    expect(ownsPress(shield, [7])).toBe(false);
  });

  it("gives a shield the press where no control is over it: the table's own, under it, must not hear it", () => {
    expect(ownsPress(shield, [2])).toBe(true);
    expect(ownsPress(shield, null)).toBe(true);
  });

  it("gives a scrim or a scroll zone every press it takes, and a tap control none", () => {
    expect(ownsPress({ registered: false, shield: null }, [7])).toBe(true);
    expect(ownsPress({ registered: true, shield: null }, [7])).toBe(false);
    expect(ownsPress(null, [7])).toBe(false);
  });
});

describe("TapTracker.strayed", () => {
  const at = { x: 100, y: 100 };
  const here = { id: "btn", foreign: false };
  const after = (touch: boolean, path: readonly number[]): boolean => {
    const tracker = new TapTracker();
    tracker.down(1, here, at, 0, touch, 5);
    for (const x of path) tracker.move(1, { x, y: at.y }, here);
    return tracker.strayed(1, 5);
  };

  it("is a finger that left the slop, though it came back", () => {
    expect(after(true, [160, 100])).toBe(true);
    expect(after(true, [106, 100])).toBe(false);
  });

  it("is never a mouse, whose own rule is leaving the control", () => {
    expect(after(false, [160, 100])).toBe(false);
  });
});
