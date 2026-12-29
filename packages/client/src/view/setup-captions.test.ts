import { afterEach, expect, test } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { captionAt, openingCaptions, SETUP_STEPS, villainsAsTold } from "./setup-captions.js";
import { endOf, openingPlan } from "./setup-timeline.js";

afterEach(useEnglish);

const rhino = { title: "Rhino, stage I", hp: 14 };
const input = {
  plan: openingPlan({ groundMs: 1700, held: 2, lands: 5, shown: 1, cards: 6 }),
  campaign: false,
  hero: "Peter Parker",
  against: "Rhino",
  villains: [[rhino]],
  scheme: "The Break-In!",
  obligations: ["Eviction Notice"],
  hand: { count: 6, name: "Peter Parker" },
};

test("each part of the opening is named as it happens", () => {
  const { plan } = input;
  const captions = openingCaptions(input);
  const at = (time: number) => captionAt(captions, time)!;
  expect(at(0).words).toBe("Peter Parker against Rhino");
  expect(at(plan.held[0]!.start)).toMatchObject({
    title: "Rhino, stage I",
    words: "14 health. Main scheme: The Break-In!",
  });
  // The scheme is held up under the same words.
  expect(at(plan.held[1]!.start).title).toBe("Rhino, stage I");
  expect(at(plan.shown[0]!.start).words).toBe("Eviction Notice goes into the encounter deck");
  expect(at(plan.deals[0]!.start).words).toBe("6 cards for Peter Parker");
  expect(captions.map((caption) => caption.step)).toEqual([1, 2, 3, 4]);
  expect(SETUP_STEPS).toBe(5);
});

test("several villains are each named as they are held up", () => {
  const plan = openingPlan({ groundMs: 0, held: 3, lands: 5, shown: 4, cards: 6 });
  const war = { title: "War, side B", hp: null };
  const villains = villainsAsTold([], [rhino, war]);
  const captions = openingCaptions({ ...input, plan, villains, obligations: ["a", "b", "c", "d"] });
  expect(captionAt(captions, plan.held[1]!.start)).toMatchObject({
    title: "War, side B",
    words: "Main scheme: The Break-In!",
  });
  expect(captionAt(captions, plan.lands[0]!.start)!.words).toBe("4 obligations go into the encounter deck");
});

test("two villains who share a side are named one after the other while the first card is held up", () => {
  const plan = openingPlan({ groundMs: 0, held: 1, lands: 5, cards: 6 });
  const corvus = { title: "Corvus Glaive, stage I", hp: 12 };
  const captions = openingCaptions({ ...input, plan, villains: villainsAsTold([rhino, corvus], []) });
  const first = captionAt(captions, plan.held[0]!.start)!;
  const second = captionAt(captions, endOf(plan.held[0]!) - 1)!;
  expect(first).toMatchObject({ title: "Rhino, stage I", words: "14 health. Main scheme: The Break-In!" });
  expect(second).toMatchObject({
    title: "Corvus Glaive, stage I",
    words: "12 health. Main scheme: The Break-In!",
  });
  const next = captions.find((caption) => caption.at > second.at)!;
  expect(second.at - first.at, "each up for long enough to read a name").toBeGreaterThan(500);
  expect(next.at - second.at).toBeGreaterThan(500);
  // With one on the side and others held up, the side's comes with the first of those.
  expect(villainsAsTold([1], [2, 3])).toEqual([[1, 2], [3]]);
});

test("a hidden hand is nobody's by name, and a campaign's quick cards are not read out", () => {
  useSpanish();
  const plan = openingPlan({ groundMs: 2050, held: 0, lands: 6, cards: 6, campaign: true });
  const captions = openingCaptions({ ...input, plan, campaign: true, hand: { count: 6, name: null } });
  expect(captions.map(({ step, words }) => [step, words])).toEqual([
    [1, "Peter Parker contra Rhino"],
    [4, "6 cartas"],
  ]);
});
