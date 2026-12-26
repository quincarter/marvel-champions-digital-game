import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const SM_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "six",
    moment: { kind: "before", scenarioId: "sinister-six" },
    show: "sequence",
    pictures: [
      {
        name: "six-b",
        focus: portrait(0.12, 0.6),
        at: { tall: "bottom-left", wide: "bottom-right" },
        caption: "All of them at once, {you}. Somebody has been making friends.",
      },
      {
        name: "six-c",
        focus: portrait(0.18, 0.65),
        at: { tall: "bottom-left", wide: "bottom-right" },
        caption: "They close in from every side. Falling is allowed, {you}. Staying down is not.",
      },
    ],
  },
];
