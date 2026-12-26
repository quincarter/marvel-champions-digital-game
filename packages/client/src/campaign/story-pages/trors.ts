import { portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const TRORS_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "skull",
    moment: { kind: "before", scenarioId: "red-skull" },
    show: "sequence",
    pictures: [
      {
        name: "skull-a",
        focus: portrait(0.15, 0.55),
        caption: "Every door Hydra opened leads back to him, {you}. Shields up.",
      },
    ],
  },
  {
    id: "skull-falls",
    moment: { kind: "after", scenarioId: "red-skull", result: "won" },
    show: "sequence",
    pictures: [
      {
        name: "skull-d",
        focus: portrait(0.15, 0.7),
        caption: "The Skull goes down, {you}, and this time he stays there.",
        framed: true,
      },
    ],
  },
];
