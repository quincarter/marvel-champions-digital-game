/** The options a table is laid out with in play, for the tests that hold every layout to the same tables. */
import type { AnchorTable } from "../view/guide-anchor.js";
import { isSmallScreen, type FormFactor, type LayoutOptions, type Rect } from "../view/layout.js";
import { REVIEW_HANDLE_WIDTH } from "../view/villain-review.js";
import { boardLayout } from "./board-layout.js";

/** Each option a layout is asked for in play, alone, and the ones that meet on a busy table together. */
export const LAYOUT_CASES: Readonly<Record<string, LayoutOptions>> = {
  solo: { playerCount: 1 },
  "four heroes": { playerCount: 4 },
  "turn and prompt rows": { playerCount: 2, chromeExtra: 96 },
  "large cards": { playerCount: 2, cardScale: 1.5 },
  "review handle": { playerCount: 2, reviewHandle: REVIEW_HANDLE_WIDTH },
  "replay bar": { playerCount: 1, replayBar: 138 },
  "neutral area": { playerCount: 2, neutralArea: true, scenarioArea: true },
  "guide rail": { playerCount: 1, guideRail: { side: "left", width: 300 } },
  "villain rail": { playerCount: 2, villainDock: 420 },
  "villain band, half grown": { playerCount: 2, villainBand: { tall: true, grow: 0.5 } },
  "villain band": { playerCount: 2, villainBand: { tall: true } },
  "all at once": {
    playerCount: 4,
    chromeExtra: 44,
    cardScale: 1.25,
    neutralArea: true,
    scenarioArea: true,
    reviewHandle: REVIEW_HANDLE_WIDTH,
    guideRail: { side: "left", width: 300 },
    villainDock: 360,
  },
};

/** The guide rail and the docked villain phase stand beside the table, which a small screen has no room for. */
export const isPlayed = (formFactor: FormFactor, options: LayoutOptions): boolean =>
  !isSmallScreen(formFactor) || !(options.guideRail || options.villainDock);

/** The table a lesson points into, as the board hands it over. */
export const anchorTable = (viewport: Rect, options: LayoutOptions): AnchorTable => ({
  layout: boardLayout(viewport, options),
  onTab: (tab) => boardLayout(viewport, { ...options, activeTab: tab }),
});
