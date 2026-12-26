import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const MTS_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "thanos",
    moment: { kind: "before", scenarioId: "thanos" },
    show: "sequence",
    pictures: [
      {
        name: "thanos-a",
        focus: portrait(0.22, 0.65),
        caption: "That smile says he thinks it is already over, {you}. Show him otherwise.",
        speech: { name: "Thanos", nameEs: "Thanos", text: "Come closer. I want you to see it happen." },
      },
    ],
  },
];
