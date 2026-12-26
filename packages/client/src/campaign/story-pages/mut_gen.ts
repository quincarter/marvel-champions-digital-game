import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const MUT_GEN_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "future",
    moment: { kind: "before", scenarioId: "project-wideawake" },
    show: "sequence",
    pictures: [
      {
        name: "future-c",
        focus: portrait(0.02, 0.5),
        caption:
          "This is where it ends if the Sentinels win, {you}: a burning city, and almost nobody left to stand against them.",
      },
      {
        name: "future-a",
        focus: portrait(0.18, 0.65),
        caption: "That future is reaching back for this one. Don't let it get a grip, {you}.",
      },
    ],
  },
];
