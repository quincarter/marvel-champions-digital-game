/**
 * Every Classic position, at every screen size, held to a recording made before the table learned to have more than one
 * layout (issue #659). `classic-positions.txt` was written by the code as it stood then: a line that changes is a zone
 * that moved on every player's table, so only re-record it (`vitest -u`) for a move Classic is meant to make.
 */
import { expect, test } from "vitest";
import { boardLayout } from "../board-layout.js";
import {
  isSmallScreen,
  PHONE_TABS,
  scrollLayout,
  type FormFactor,
  type LayoutOptions,
  type Rect,
  type ZoneName,
} from "../../view/layout.js";
import { REVIEW_HANDLE_WIDTH } from "../../view/villain-review.js";

/** The sizes the game is checked at, both ways up, and the edges of each breakpoint (`formFactorFor`). */
const SIZES: readonly (readonly [number, number])[] = [
  [375, 667],
  [390, 844],
  [412, 924],
  [667, 375],
  [767, 1000],
  [768, 499],
  [768, 500],
  [768, 1024],
  [820, 1180],
  [860, 360],
  [1024, 768],
  [1180, 820],
  [1279, 800],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [3440, 1440],
];

/** Each option a layout is asked for in play, alone, and the ones that meet on a busy table together. */
const CASES: Readonly<Record<string, LayoutOptions>> = {
  solo: { playerCount: 1 },
  "four heroes": { playerCount: 4 },
  "turn and prompt rows": { playerCount: 2, chromeExtra: 96 },
  "large cards": { playerCount: 2, cardScale: 1.5 },
  "review handle": { playerCount: 2, reviewHandle: REVIEW_HANDLE_WIDTH },
  "replay bar": { playerCount: 1, replayBar: 138 },
  "neutral area": { playerCount: 2, neutralArea: true },
  "guide rail": { playerCount: 1, guideRail: { side: "left", width: 300 } },
  "villain rail": { playerCount: 2, villainDock: 420 },
  "villain band, half grown": { playerCount: 2, villainBand: { tall: true, grow: 0.5 } },
  "villain band": { playerCount: 2, villainBand: { tall: true } },
  "all at once": {
    playerCount: 4,
    chromeExtra: 44,
    cardScale: 1.25,
    neutralArea: true,
    reviewHandle: REVIEW_HANDLE_WIDTH,
    guideRail: { side: "left", width: 300 },
    villainDock: 360,
  },
};

/** The guide rail and the docked villain phase stand beside the table, which a small screen has no room for. */
const isPlayed = (formFactor: FormFactor, options: LayoutOptions): boolean =>
  !isSmallScreen(formFactor) || !(options.guideRail || options.villainDock);

/** The order they are recorded in. */
const ZONES = [
  "chrome",
  "tabs",
  "threat",
  "enemies",
  "me",
  "playArea",
  "team",
  "encounter",
  "log",
  "hand",
  "actionBar",
] as const satisfies readonly ZoneName[];

const at = (rect: Rect | null): string => (rect ? `${rect.x},${rect.y} ${rect.width}x${rect.height}` : "none");

function recordOf(width: number, height: number, options: LayoutOptions): string {
  const layout = boardLayout({ x: 0, y: 0, width, height }, options);
  // Scrolled as far as it goes, for the cases that scroll: the scrolling zones move and the pinned ones stay.
  const end = scrollLayout(layout, layout.maxScroll);
  return [
    `${layout.formFactor} tab=${layout.activeTab ?? "none"}${layout.compactPlayerRow ? " compact" : ""}`,
    `window=${at(layout.tableWindow)} content=${layout.contentHeight} scroll=${layout.maxScroll}`,
    ...ZONES.map((name) => `${name}=${at(layout.zones[name])}`),
    ...(end.scrollY > 0
      ? [
          `end: ${ZONES.map((name) => end.zones[name])
            .map((rect) => rect?.y ?? "none")
            .join(" ")}`,
        ]
      : []),
  ].join(" | ");
}

test("every Classic zone is where it was, at every screen size", async () => {
  const lines = SIZES.flatMap(([width, height]) => [
    `## ${width}x${height}`,
    ...Object.entries(CASES).flatMap(([name, options]) => {
      const first = boardLayout({ x: 0, y: 0, width, height }, options);
      if (!isPlayed(first.formFactor, options)) return [];
      const tabs = first.tabbed ? PHONE_TABS : [undefined];
      return tabs.map(
        (activeTab) => `${name}: ${recordOf(width, height, { ...options, ...(activeTab ? { activeTab } : {}) })}`,
      );
    }),
  ]);
  await expect(`${lines.join("\n")}\n`).toMatchFileSnapshot("./classic-positions.txt");
});
