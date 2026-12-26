import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const FNE_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "kingpin",
    moment: { kind: "before", scenarioId: "kingpin" },
    show: "sequence",
    pictures: [
      {
        name: "kingpin-a",
        focus: portrait(0.09, 0.65),
        caption: "Every road in this city leads to his door, {you}. Look how big he thinks he is.",
      },
      {
        name: "kingpin-c",
        focus: portrait(0.14, 0.55),
        caption: "No more go-betweens, {you}. Just him, you and whoever is still standing.",
        speech: { name: "Kingpin", nameEs: "Kingpin", text: "This city answers to me. So will you." },
      },
    ],
  },
  {
    id: "kingpin-falls",
    moment: { kind: "after", scenarioId: "kingpin", result: "won" },
    show: "sequence",
    pictures: [
      {
        name: "kingpin-d",
        focus: portrait(0.25, 0.8),
        caption: "Down he goes, {you}. The city can breathe tonight.",
        framed: true,
      },
    ],
  },
];
