import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { formatLayoutSnapshot, layoutLinesOf, noteRefit, type LayoutSnapshot } from "./layout-snapshot.js";

const SNAPSHOT: LayoutSnapshot = {
  inner: { width: 402, height: 874 },
  clientHeight: 874,
  screen: { width: 402, height: 874 },
  visual: { width: 402, height: 874, offsetTop: 0, scale: 1 },
  safeArea: [62, 0, 34, 0],
  game: { top: 62, bottom: 840, width: 402, height: 778 },
  gameStyle: "",
  canvas: { top: 62, bottom: 936, width: 402, height: 874 },
  canvasStyle: { width: 1206, height: 2622, cssWidth: "402px", cssHeight: "874px" },
  gameSize: { width: 402, height: 874 },
  parentSize: { width: 402, height: 778 },
  displaySize: { width: 402, height: 874 },
  renderer: { width: 402, height: 874 },
  buffer: { width: 1206, height: 2622 },
  uiLayer: { top: 62, bottom: 840, width: 402, height: 778 },
  domContainer: {
    width: "402px",
    height: "778px",
    transform: "scale(1.1,1.1)",
    box: { top: 62, bottom: 918, width: 442, height: 856 },
  },
  scrollTop: 0,
  viewportMeta: "width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1",
};

describe("formatLayoutSnapshot (#1112)", () => {
  it("writes every measure on one line, so a stale game size against #game's real box shows", () => {
    const line = formatLayoutSnapshot(SNAPSHOT);
    expect(line).toContain("inner 402x874, clientHeight 874, screen 402x874");
    expect(line).toContain("visual 402x874 offsetTop 0 scale 1");
    expect(line).toContain("safe area 62/0/34/0");
    expect(line).toContain('#game 402x778 top 62 bottom 840 style ""');
    expect(line).toContain("canvas 402x874 top 62 bottom 936 (1206x2622 buffer attrs, style 402px/874px)");
    expect(line).toContain("gameSize 402x874, parentSize 402x778, displaySize 402x874");
    expect(line).toContain("renderer 402x874, buffer 1206x2622");
    expect(line).toContain("ui layer 402x778 top 62 bottom 840");
    expect(line).toContain('dom container style 402px/778px transform "scale(1.1,1.1)" box 442x856 top 62 bottom 918');
    expect(line).toContain("scrollTop 0");
    expect(line).toContain('meta "width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1"');
  });

  it("marks what could not be read", () => {
    const line = formatLayoutSnapshot({
      ...SNAPSHOT,
      visual: null,
      safeArea: null,
      game: null,
      canvasStyle: null,
      gameSize: null,
      buffer: null,
    });
    expect(line).toContain("visual ?");
    expect(line).toContain("safe area ?");
    expect(line).toContain('#game ? style ""');
    expect(line).toContain("gameSize ?");
    expect(line).toContain("buffer ?");
  });
});

describe("layoutLinesOf", () => {
  it("lists the re-fits that fired, and says none before any", () => {
    const game = {} as Phaser.Game;
    expect(layoutLinesOf(game)).toEqual(["re-fits: none", "stale game size refreshes: none"]);
    noteRefit("first screen: page zoom 1.1", new Date("2026-12-01T22:30:05Z"));
    expect(layoutLinesOf(game)).toEqual([
      "re-fits: 22:30:05 first screen: page zoom 1.1",
      "stale game size refreshes: none",
    ]);
  });
});
