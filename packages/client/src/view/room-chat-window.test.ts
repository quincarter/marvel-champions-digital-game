import { expect, it } from "vitest";
import { boardLayout } from "../table-layouts/board-layout.js";
import { chatInWindow, chatOpeningPlace } from "./room-chat-window.js";

it("is a window only over loose cards on a desktop", () => {
  expect(chatInWindow({ looseCards: true, formFactor: "desktop" })).toBe(true);
  expect(chatInWindow({ formFactor: "desktop" })).toBe(false);
  for (const formFactor of ["phone", "phoneLandscape", "tabletPortrait", "tabletLandscape"] as const)
    expect(chatInWindow({ looseCards: true, formFactor })).toBe(false);
});

it("keeps its own opening place on a table without sides", () => {
  const { zones } = boardLayout({ x: 0, y: 0, width: 1440, height: 900 }, { playerCount: 1 });
  expect(chatOpeningPlace({ zones })).toBeNull();
});
