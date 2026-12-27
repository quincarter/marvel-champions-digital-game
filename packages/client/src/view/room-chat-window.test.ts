import { expect, it } from "vitest";
import { chatInWindow } from "./room-chat-window.js";

it("is a window only over loose cards on a desktop", () => {
  expect(chatInWindow({ looseCards: true, formFactor: "desktop" })).toBe(true);
  expect(chatInWindow({ formFactor: "desktop" })).toBe(false);
  for (const formFactor of ["phone", "phoneLandscape", "tabletPortrait", "tabletLandscape"] as const)
    expect(chatInWindow({ looseCards: true, formFactor })).toBe(false);
});
