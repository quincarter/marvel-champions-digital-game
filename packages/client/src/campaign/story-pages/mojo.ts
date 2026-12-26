import { band, everywhere, portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const MOJO_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "mojoworld",
    moment: { kind: "before", scenarioId: "magog" },
    show: "sequence",
    pictures: [
      {
        name: "mojo-a",
        focus: portrait(0.38, 0.85),
        // Its two printed balloons.
        clean: everywhere(band(0.17, 1)),
        caption: "Look up, {you}. Your new producer likes a big entrance, and you are in his next number.",
      },
      {
        name: "mojo-b",
        focus: portrait(0.21, 0.6),
        at: { tall: "bottom-left", wide: "bottom-right" },
        caption: "Somebody else holds the remote, {you}. Smash the set before he picks your next part.",
      },
    ],
  },
];
