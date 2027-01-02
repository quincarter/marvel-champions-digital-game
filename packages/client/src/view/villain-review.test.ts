import { describe, expect, it } from "vitest";
import type { GameState } from "@mc/engine";
import type { Rect, TableSide } from "./layout.js";
import {
  handleWords,
  reviewHandleBand,
  SIDE_HANDLE_ROOM,
  handleBandAbove,
  reviewHandleRect,
  showReviewHandle,
  slideOffset,
  villainSlideEdge,
  type VillainReview,
} from "./villain-review.js";
import { emptyWalkthrough } from "./villain-walkthrough.js";

const game = (round: number, phase: string, outcome: unknown = null): GameState =>
  ({ round, step: { phase }, outcome }) as unknown as GameState;
const review = (round: number): VillainReview => ({
  round,
  walkthrough: emptyWalkthrough(round),
  before: null,
  after: game(round + 1, "player"),
  viewer: null,
});

describe("villain review", () => {
  it("names the round at every height, turned to read up the handle where that leaves it whole", () => {
    expect(handleWords(12, 44)).toEqual({ words: "RD 12", turned: false });
    expect(handleWords(12, 100)).toEqual({ words: "◂ RD 12", turned: true });
    expect(handleWords(12, 200)).toEqual({ words: "◂ ROUND 12 VILLAIN PHASE", turned: true });
  });

  it("offers the handle in the next round's player phase only", () => {
    expect(showReviewHandle(review(1), game(2, "player"))).toBe(true);
    expect(showReviewHandle(review(1), game(2, "villain"))).toBe(false);
    expect(showReviewHandle(review(1), game(3, "player"))).toBe(false);
    expect(showReviewHandle(review(1), game(2, "player", { result: "won" }))).toBe(false);
    expect(showReviewHandle(null, game(2, "player"))).toBe(false);
  });

  it("slides the rail from the right, the band from the top and the tab from the bottom, fully off screen", () => {
    const viewport = { x: 0, y: 0, width: 1440, height: 900 };
    expect(villainSlideEdge("desktop")).toBe("right");
    expect(villainSlideEdge("tabletLandscape")).toBe("top");
    expect(villainSlideEdge("phone")).toBe("bottom");
    expect(villainSlideEdge("tabletPortrait")).toBe("bottom");
    const tablet = { x: 0, y: 0, width: 1024, height: 768 };
    const from = (kind: string, panel: Rect) => villainSlideEdge("tabletLandscape", { kind, panel, viewport: tablet });
    expect(from("rail", { x: 624, y: 44, width: 400, height: 724 })).toBe("right");
    expect(from("band", { x: 0, y: 44, width: 1024, height: 300 })).toBe("top");
    expect(from("band", { x: 0, y: 468, width: 1024, height: 300 })).toBe("bottom");
    const rail = { x: 965, y: 64, width: 475, height: 836 };
    expect(slideOffset("right", rail, viewport)).toEqual({ dx: 475, dy: 0 });
    const band = { x: 8, y: 44, width: 1008, height: 256 };
    expect(slideOffset("top", band, viewport)).toEqual({ dx: 0, dy: -300 });
    const tab = { x: 0, y: 40, width: 390, height: 540 };
    expect(slideOffset("bottom", tab, { x: 0, y: 0, width: 390, height: 844 })).toEqual({ dx: 0, dy: 804 });
  });

  it("hangs the handle on the right edge, between the chrome and the hand", () => {
    const rect = reviewHandleRect({ x: 0, y: 0, width: 1440, height: 900 }, 64, 620);
    expect(rect.x + rect.width).toBe(1440);
    expect(rect.y).toBeGreaterThanOrEqual(64);
    expect(rect.y + rect.height).toBeLessThanOrEqual(620);
    expect(rect.height).toBeGreaterThanOrEqual(120);
  });

  it("issue #1375: on a short band the handle shrinks to it rather than running over the chrome and the hand", () => {
    // A phone held sideways at 800x320: about 128px between the chrome and the hand.
    const rect = reviewHandleRect({ x: 0, y: 0, width: 800, height: 320 }, 40, 168);
    expect(rect.y).toBeGreaterThanOrEqual(40);
    expect(rect.y + rect.height).toBeLessThanOrEqual(168);
  });

  it("issue #1375: the handle centers on the part of the play area in the table window", () => {
    const window = { x: 0, y: 100, width: 390, height: 500 };
    // Wholly inside: the play area itself.
    expect(reviewHandleBand({ x: 8, y: 300, width: 340, height: 200 }, window)).toEqual({ top: 300, bottom: 500 });
    // Scrolled half out under the hand: only the part in view.
    expect(reviewHandleBand({ x: 8, y: 450, width: 340, height: 300 }, window)).toEqual({ top: 450, bottom: 600 });
    // Scrolled up past the tabs: only the part in view.
    expect(reviewHandleBand({ x: 8, y: 0, width: 340, height: 200 }, window)).toEqual({ top: 100, bottom: 200 });
    // Barely in view: hidden until the table scrolls back, not over the zones beside it.
    expect(reviewHandleBand({ x: 8, y: 560, width: 340, height: 300 }, window)).toBeNull();
    // No play area on this tab: the whole window, whose content is all kept clear of the handle.
    expect(reviewHandleBand(null, window)).toEqual({ top: 100, bottom: 600 });
  });

  it("keeps the handle off the villain's name and numbers where he is a whole side of the table", () => {
    const window: Rect = { x: 0, y: 60, width: 1440, height: 840 };
    const playArea: Rect = { x: 330, y: 440, width: 680, height: 250 };
    const side = (rect: Rect, info: Rect): TableSide => ({ rect, info, lean: { edge: "left", by: 50 } });
    const beside = side({ x: 1130, y: 60, width: 310, height: 840 }, { x: 1190, y: 540, width: 240, height: 230 });
    const band = reviewHandleBand(playArea, window, { side: beside, stackTop: 430, tagFoot: 100 })!;
    const handle = reviewHandleRect({ x: 0, y: 0, width: 1440, height: 900 }, band.top, band.bottom);
    expect(handle.y).toBeGreaterThan(beside.rect.y);
    expect(handle.y + handle.height).toBeLessThan(430);
    // A press for a thumb is enough, which is what his notes leave it (`SIDE_HANDLE_ROOM`); under that it hides.
    const folded = reviewHandleBand(playArea, window, {
      side: beside,
      stackTop: 100 + SIDE_HANDLE_ROOM,
      tagFoot: 100,
    })!;
    expect(folded.bottom - folded.top).toBe(44);
    expect(reviewHandleBand(playArea, window, { side: beside, stackTop: 140, tagFoot: 100 })).toBeNull();
    // On an upright table he stands above the play area, which the handle stays level with.
    const above = side({ x: 700, y: 60, width: 740, height: 180 }, { x: 740, y: 140, width: 690, height: 90 });
    expect(reviewHandleBand(playArea, window, { side: above, stackTop: 130, tagFoot: 90 })).toEqual({
      top: 440,
      bottom: 690,
    });
  });
});

describe("the review handle beside a pay step", () => {
  const band = { top: 100, bottom: 500 };
  const bar = (y: number): Rect => ({ x: 0, y, width: 390, height: 200 });

  it("ends above a bar grown up over the table, and hides where too little is left", () => {
    expect(handleBandAbove(band, null)).toEqual(band);
    expect(handleBandAbove(band, bar(600))).toEqual(band);
    expect(handleBandAbove(band, bar(440))).toEqual({ top: 100, bottom: 436 });
    expect(handleBandAbove(band, bar(150))).toBeNull();
  });
});
