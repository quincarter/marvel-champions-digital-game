import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const NEXT_EVOL_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "hope",
    moment: { kind: "before", scenarioId: "morlock-siege" },
    show: "sequence",
    pictures: [
      {
        name: "hope-a",
        focus: portrait(0.09, 0.6),
        caption: "Hope grew up in ruins like these, {you}. Somebody always wants her. Stand in the way.",
      },
    ],
  },
];
