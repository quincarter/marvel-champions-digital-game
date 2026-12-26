import { WHOLE, band, column } from "./focus.js";
import type { StoryPage } from "./types.js";

export const AOS_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "zemo",
    moment: { kind: "before", scenarioId: "baron-zemo" },
    show: "sequence",
    pictures: [
      {
        name: "zemo-b",
        focus: { tall: column(0.55, 1), wide: WHOLE },
        caption: "Somebody has been recruiting, {you}. A full hangar, and nobody in it is on your side.",
      },
      {
        name: "zemo-a",
        // Its balloon is at the very top: shown whole, and on a phone clear of the title and Skip.
        focus: { tall: column(0.21, 1), wide: band(0, 0.55) },
        caption: "Zemo has a plan, friends to carry it out and a grudge to share with you, {you}.",
      },
    ],
  },
];
