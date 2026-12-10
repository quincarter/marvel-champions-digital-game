/** The Between scenarios element tests' helpers: the campaign ones, and the samples the elements draw. */
import type {
  BetweenMineModel,
  BetweenOptionModel,
  BetweenPageModel,
  BetweenProposalModel,
  BetweenPromptModel,
  BetweenSeatModel,
} from "./campaign-between.types.js";

export * from "../campaign/test-support.js";

export const option: BetweenOptionModel = {
  id: "27040",
  key: "reward:1",
  stop: "pick:reward:1:27040",
  name: "Shield Gear",
  cardId: "27040",
  picture: null,
  chosen: false,
  tag: null,
  pickable: true,
  action: "pick",
};

export const seats: BetweenSeatModel[] = [
  { seatNumber: 1, heroName: "Spider-Man", holder: "You", status: "deciding", statusLabel: "Deciding", mine: true },
  { seatNumber: 2, heroName: "She-Hulk", holder: "Mara", status: "done", statusLabel: "Done", mine: false },
];

export const prompt: BetweenPromptModel = {
  key: "reward:1",
  heroName: "Spider-Man",
  text: "Take one card.",
  citation: "MC27 p. 22",
  line: "Your pick",
  mine: true,
  answered: false,
  options: [option, { ...option, id: "27041", stop: "pick:reward:1:27041", name: "Taken Gear" }],
  decline: { stop: "decline:reward:1", label: "Keep none", chosen: false },
  confirm: { stop: "confirm:reward:1", label: "Confirm", enabled: true, reason: null, glyph: null },
};

export const proposal: BetweenProposalModel = {
  key: "group:1",
  text: "Pick the villain.",
  citation: "MC27 p. 23",
  options: [{ ...option, key: "group:1", pickable: false, action: "none", chosen: true, tag: "Proposed" }],
  line: "The host proposes: Shield Gear",
  locked: null,
  marks: [
    { hero: "Spider-Man", words: "has not said", mark: null },
    { hero: "She-Hulk", words: "is fine with it", mark: "fine" },
  ],
  mine: {
    mark: null,
    fine: { stop: "mark:group:1:fine", label: "Fine" },
    wait: { stop: "mark:group:1:wait", label: "Wait" },
  },
};

export const mine: BetweenMineModel = {
  seat: "s1",
  heroName: "Spider-Man",
  hero: "01001a",
  rewards: [
    {
      ...option,
      id: "27044",
      cardId: "27044",
      stop: "reward:s1:27044",
      action: "reward",
      seat: "s1",
      included: true,
      chosen: true,
    },
  ],
  rewardsHeading: "Optional rewards",
  deck: { stop: "edit:s1:deck", label: "Edit your deck" },
  switches: [{ stop: "edit:s1:switch:01010a", hero: "01010a", label: "Switch to Captain Marvel" }],
  freeze: { stop: "edit:s1:freeze", label: "Freeze my deck" },
  frozen: null,
};

export const page: BetweenPageModel = {
  phone: false,
  wide: false,
  bar: { backLabel: "◂ Room", backName: "Room", title: "Between scenarios", right: "AFTERMATH", backGlyph: null },
  art: null,
  status: null,
  waiting: null,
  note: null,
  busy: false,
  seatsHeading: "Heroes",
  seats,
  promptsHeading: "Questions for the heroes",
  prompts: [prompt],
  proposalsHeading: "For the whole group",
  proposals: [proposal],
  mine: [mine],
  mineHeading: "Your hero",
};
