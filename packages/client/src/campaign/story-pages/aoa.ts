import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const AOA_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "apocalypse",
    moment: { kind: "before", scenarioId: "apocalypse" },
    show: "sequence",
    pictures: [
      {
        name: "apocalypse-d",
        focus: portrait(0.1, 0.6),
        caption: "No more sending others, {you}. This time he walks out himself.",
        framed: true,
        speech: { name: "Apocalypse", nameEs: "Apocalipsis", text: "Show me you are worth keeping." },
      },
    ],
  },
];
