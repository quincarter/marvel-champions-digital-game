import { WHOLE, band, column, everywhere, portrait } from "./focus.js";
import type { StoryPage } from "./types.js";

export const GMW_STORY_PAGES: readonly StoryPage[] = [
  {
    id: "museum",
    moment: { kind: "before", scenarioId: "infiltrate-the-museum" },
    show: "sequence",
    pictures: [
      {
        name: "museum-d",
        focus: { tall: WHOLE, wide: WHOLE },
        caption: "The front door is wide open, {you}. A thief this proud likes visitors.",
        framed: true,
      },
      {
        name: "museum-a",
        focus: portrait(0.08, 0.5),
        caption: "Tivan raises a glass to his new guests. He is already picking a shelf for you.",
        solo: "Tivan raises a glass to his new guest. He is already picking a shelf for you.",
      },
    ],
  },
  {
    id: "alarm",
    moment: { kind: "before", scenarioId: "escape-the-museum" },
    show: "alternatives",
    pictures: [
      {
        name: "alarm-a",
        focus: { tall: column(0.45, 1), wide: WHOLE },
        caption: "The walls are coming down, {you}. Pick a hole and go.",
      },
      {
        name: "alarm-b",
        focus: portrait(0.07, 0.6),
        caption: "Everyone with any sense is running for the door, {you}. Join them.",
      },
      {
        name: "alarm-c",
        focus: portrait(0.12, 0.55),
        caption: "The alarms drew a crowd, {you}. Keep your head down and your feet moving.",
      },
      {
        name: "alarm-d",
        focus: portrait(0.17, 0.55),
        caption: "Some people plan their exits, {you}. Find yours before the doors lock.",
      },
    ],
  },
  {
    id: "knowhere",
    moment: { kind: "market", scenarioId: "infiltrate-the-museum" },
    show: "sequence",
    pictures: [
      {
        name: "knowhere-c",
        focus: { tall: column(0.3, 0.75), wide: WHOLE },
        // Small captions at the left edge and the bottom right; a tall screen leaves both off its sides.
        clean: { tall: WHOLE, wide: band(0.29, 0.885) },
        caption: "Knowhere, {you}: a mining town in a dead giant's head. Don't ask where the stock comes from.",
      },
      {
        name: "knowhere-a",
        focus: { tall: band(0.08, 1), wide: band(0.28, 0.75) },
        clean: everywhere(band(0.075, 1)),
        caption: "The Market is open. Count your units twice, {you}.",
      },
    ],
  },
  {
    id: "stone",
    moment: { kind: "after", scenarioId: "nebula", when: { flag: "powerStoneControl", is: true } },
    show: "sequence",
    pictures: [
      {
        name: "stone-a",
        focus: portrait(0.24, 0.7),
        caption:
          "The Power Stone has left Nebula's hands, {holder}, and it is yours to carry now. Someone will want it back.",
      },
    ],
  },
];
