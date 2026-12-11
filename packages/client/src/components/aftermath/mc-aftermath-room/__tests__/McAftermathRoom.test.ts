// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, stopsOf, wordsOf } from "../../test-support.js";
import type { AftermathEvent, AftermathRoomModel } from "../../aftermath.types.js";
import "../mc-aftermath-room.js";

afterEach(() => document.body.replaceChildren());

const model: AftermathRoomModel = {
  heading: "Heroes at the table",
  seats: [
    { seat: 1, hero: "Groot", tone: "yours", line: "Yours to answer", answer: null, hand: null },
    {
      seat: 2,
      hero: "Rocket",
      tone: "away",
      line: "Ana is away",
      answer: { stop: "room-answer:2", label: "Answer for Rocket", active: false },
      hand: {
        button: { stop: "room-hand:2", label: "Hand to…", active: true },
        open: true,
        candidates: [{ stop: "room-give:2:p-3", label: "Ben", participant: "p-3" }],
        nobody: "No one is connected to hand this hero to.",
      },
    },
    { seat: 3, hero: "Gamora", tone: "waiting", line: "Waiting for Cy", answer: null, hand: null },
  ],
  proposals: [
    {
      key: "k",
      text: "Pick a villain.",
      proposed: "Proposed: Rhino",
      marks: [
        { seat: 2, text: "Rocket: fine", tone: "fine" },
        { seat: 3, text: "Gamora: wait", tone: "wait" },
      ],
      advice: "Marks are advice. You decide when to lock.",
      locked: null,
    },
  ],
  note: null,
};

const events = (el: Element): AftermathEvent[] => {
  const seen: AftermathEvent[] = [];
  el.addEventListener("mc-aftermath", (event) => seen.push((event as CustomEvent<AftermathEvent>).detail));
  return seen;
};

describe("mc-aftermath-room", () => {
  it("says who holds each hero, the proposal and each mark", async () => {
    const el = await mount("mc-aftermath-room", { model });
    const words = wordsOf(el);
    for (const text of [
      "Waiting for Cy",
      "Ana is away",
      "Proposed: Rhino",
      "Rocket: fine",
      "Gamora: wait",
      "Marks are advice",
    ]) {
      expect(words).toContain(text);
    }
  });

  it("raises Answer for, Hand to and the player picked from the list, each on its own stop", async () => {
    const el = await mount("mc-aftermath-room", { model });
    expect(stopsOf(el).sort()).toEqual(["room-answer:2", "room-give:2:p-3", "room-hand:2"]);
    const seen = events(el);
    for (const key of ["room-answer:2", "room-hand:2", "room-give:2:p-3"])
      findAll(el, `[data-stop='${key}']`)[0]!.click();
    expect(seen).toEqual([
      { type: "room-answer", seat: 2 },
      { type: "room-hand", seat: 2 },
      { type: "room-give", seat: 2, participant: "p-3" },
    ]);
  });

  it("says when nobody is connected to hand a hero to", async () => {
    const away = model.seats[1]!;
    const el = await mount("mc-aftermath-room", {
      model: { ...model, seats: [{ ...away, hand: { ...away.hand!, candidates: [] } }], proposals: [] },
    });
    expect(wordsOf(el)).toContain("No one is connected");
  });
});
