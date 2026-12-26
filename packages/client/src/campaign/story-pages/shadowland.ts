import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const SHADOWLAND_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "shadowland",
    moment: { kind: "before", scenarioId: "shadows-in-the-night" },
    show: "sequence",
    pictures: [
      {
        name: "shadowland-b",
        focus: portrait(0.07, 0.55),
        caption: "The Hand built itself a fortress across the street, {you}. Someone inside expects company.",
      },
      {
        name: "shadowland-a",
        focus: portrait(0.05, 0.6),
        caption: "A whole army waits under that moon, {you}. Go in quietly, if you still can.",
      },
    ],
  },
];
