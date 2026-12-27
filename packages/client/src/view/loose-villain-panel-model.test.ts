import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { stepPanelContent, type StepFacts, type StepInterrupt } from "./loose-villain-panel-model.js";

const id = (value: string): InstanceId => value as InstanceId;

const facts: StepFacts = {
  happening: { headline: "Rhino attacks you", lines: ["Damage 2"], card: id("rhino") },
  unsaid: null,
  heldBoost: null,
  revealed: null,
  defend: null,
  order: null,
  chooseOne: null,
  interrupt: null,
  gate: null,
  flipWaits: false,
  cardHeld: false,
  following: false,
  waitingOn: null,
};

const interrupt: StepInterrupt = {
  options: [{ optionId: "a", instanceId: id("backflip"), action: "Play Backflip", counter: null }],
  picks: [],
  headline: "Backflip",
  windowTitle: "Your interrupt window",
  costWarning: null,
  hp: null,
  cardName: "Backflip",
  rulesText: "Prevent all of that damage.",
  confirmLabel: "Confirm",
};
const two: StepInterrupt = {
  ...interrupt,
  options: [
    ...interrupt.options,
    { optionId: "b", instanceId: id("sense"), action: "Use Spider-Sense", counter: null },
  ],
};

describe("stepPanelContent", () => {
  it("answers one interrupt at once, with a way to let it resolve", () => {
    const content = stepPanelContent({ ...facts, interrupt });
    expect(content.choices).toEqual([]);
    expect(content.primary?.action).toEqual({ kind: "resolve", optionIds: ["a"] });
    expect(content.primary?.primary).toBeUndefined();
    expect(content.second?.action).toEqual({ kind: "resolve", optionIds: [] });
  });

  it("picks among several before it confirms", () => {
    const none = stepPanelContent({ ...facts, interrupt: two });
    expect(none.choices.map((c) => c.action.kind)).toEqual(["togglePick", "togglePick"]);
    expect(none.primary?.enabled).toBe(false);
    const one = stepPanelContent({ ...facts, interrupt: { ...two, picks: ["b"] } });
    expect(one.primary?.action).toEqual({ kind: "resolve", optionIds: ["b"] });
  });

  it("adds the damage up for the attack and for an answer to it, but never over a cost to read", () => {
    const sum = {
      boxes: [
        { value: "2", label: "ATK", hue: "atk" },
        { value: "2", label: "Damage", hue: "total" },
      ],
      ops: ["="],
      words: "Damage 2",
    } as const;
    const attack = { ...facts, happening: { ...facts.happening, sum, landing: true } };
    const hp = { targetName: "Spider-Man", now: 10, ifResolves: 8, withInterrupt: 10 };
    expect(stepPanelContent(attack).sum).toBe(sum);
    expect(stepPanelContent({ ...attack, interrupt: { ...interrupt, hp } }).sum).toBe(sum);
    // The health it leaves is what the answer is picked on, so the boxes may not push that line out.
    expect(stepPanelContent({ ...attack, interrupt: { ...interrupt, hp } }).sumNeedsLine).toBe(true);
    expect(stepPanelContent(attack).sumNeedsLine).toBe(false);
    // Damage that is not that attack's own hit: its overkill, or another card's.
    const landed = { ...attack, happening: { ...attack.happening, landing: false } };
    expect(stepPanelContent({ ...landed, interrupt: { ...interrupt, hp } }).sum).toBeNull();
    // An answer to something other than damage has nothing to add up.
    expect(stepPanelContent({ ...attack, interrupt }).sum).toBeNull();
    const costly = { ...interrupt, hp, costWarning: "You would not pay." };
    expect(stepPanelContent({ ...attack, interrupt: costly }).sum).toBeNull();
  });

  it("never makes a press that leaves a cost unpaid the default", () => {
    const content = stepPanelContent({ ...facts, interrupt: { ...interrupt, costWarning: "You would not pay." } });
    expect(content.primary?.primary).toBe(false);
    expect(content.lines).toContain("You would not pay.");
  });

  it("offers nothing for another seat's decision, and says whose it is", () => {
    const content = stepPanelContent({ ...facts, waitingOn: "Waiting for Hulk" });
    expect(content.primary).toBeNull();
    expect(content.choices).toEqual([]);
    expect(content.lines[0]).toBe("Waiting for Hulk");
  });

  it("tells a following guest the host moves it on", () => {
    expect(stepPanelContent({ ...facts, following: true }).lines).toHaveLength(2);
  });

  it("keeps a turning card's name and words back, and offers the flip", () => {
    const revealed = {
      instanceId: id("x"),
      name: "Assault",
      notes: ["Dealt to you"],
      said: "You revealed Assault.",
      rulesText: "When Revealed: attacks.",
    };
    const hidden = stepPanelContent({ ...facts, revealed: { ...revealed, hidden: true }, flipWaits: true });
    expect([hidden.headline, ...hidden.lines].join(" ")).not.toContain("Assault");
    expect(hidden.primary?.action).toEqual({ kind: "flip" });
    const shown = stepPanelContent({ ...facts, revealed: { ...revealed, hidden: false }, cardHeld: true });
    expect(shown.headline).toBe("Assault");
    expect(shown.primary?.action).toEqual({ kind: "next" });
  });

  it("says a beat its own words would not, after them", () => {
    expect(stepPanelContent({ ...facts, unsaid: "You are stunned." }).lines).toEqual(["Damage 2", "You are stunned."]);
  });

  it("shows a held boost card with its Boost words", () => {
    const content = stepPanelContent({
      ...facts,
      heldBoost: { instanceId: id("boost"), note: "Turned up for Rhino", rulesText: "Boost: stun." },
      cardHeld: true,
    });
    expect([content.body, content.card]).toEqual(["reveal", "boost"]);
    expect(content.lines).toContain("Boost: stun.");
  });

  it("starts the phase, with Nevermind only while it can be taken back", () => {
    const start = (canNevermind: boolean) =>
      stepPanelContent({ ...facts, gate: { kind: "start", lead: "you drew a card", canNevermind } });
    expect(start(true).primary?.action).toEqual({ kind: "start" });
    expect(start(true).second?.cancels).toBe(true);
    expect(start(false).second).toBeNull();
  });

  it("confirms a defender only once one is picked, naming them", () => {
    const option = { optionId: "d", name: "Vision", takes: "take 2", short: "Tough" };
    const defend = {
      headline: "Shocker attacks you",
      card: id("shocker"),
      options: [{ ...option, lines: ["Now 3 of 4"] }],
      lines: ["Attack 2"],
      brief: "Shocker attacks you: 2. Who defends?",
    };
    const before = stepPanelContent({ ...facts, defend: { ...defend, picked: null } });
    expect(before.primary).toBeNull();
    expect(before.lines).toEqual(["Attack 2"]);
    expect(before.choices[0]).toMatchObject({ label: "Vision", sub: "take 2 · Tough" });
    // With no room for the lines, the headline alone asks it.
    expect(before.headlineAlone).toBe("Shocker attacks you: 2. Who defends?");
    const after = stepPanelContent({ ...facts, defend: { ...defend, picked: "d" } });
    expect(after.primary?.label).toBe("Defend with Vision");
    expect(after.lines).toEqual(["Now 3 of 4"]);
  });

  it("leaves an order to Start or ANSWER while the phase has not got to it", () => {
    const order = {
      options: [{ optionId: "a", instanceId: id("a"), name: "Sandman" }],
      picked: [],
      min: 1,
      max: 1,
      headline: "Choose a minion to activate",
      line: "",
      decider: null,
      later: false,
    };
    const start = stepPanelContent({ ...facts, order, gate: { kind: "start", lead: "", canNevermind: true } });
    expect([start.primary?.action.kind, start.choices]).toEqual(["start", []]);
    expect(start.second?.action.kind).toBe("nevermind");
    const held = stepPanelContent({
      ...facts,
      order,
      gate: { kind: "decision", title: "Your decision", text: "", cardInstanceId: null, waiting: false },
    });
    expect([held.primary?.action.kind, held.choices]).toEqual(["answer", []]);
  });

  it("says who goes next once another minion has gone", () => {
    const options = [
      { optionId: "a", instanceId: id("a"), name: "Sandman" },
      { optionId: "b", instanceId: id("b"), name: "Shocker" },
    ];
    const order = { options, picked: ["b"], min: 1, max: 1, headline: "", line: "", decider: null };
    const label = (later: boolean) => stepPanelContent({ ...facts, order: { ...order, later } }).primary?.label;
    expect([label(false), label(true)]).toEqual(["Shocker goes first", "Shocker goes next"]);
  });

  it("confirms an order once every enemy has its number", () => {
    const options = [
      { optionId: "a", instanceId: id("a"), name: "Sandman" },
      { optionId: "b", instanceId: id("b"), name: "Shocker" },
    ];
    const order = { options, min: 2, max: 2, headline: "Order the minions", line: "", decider: null, later: false };
    expect(stepPanelContent({ ...facts, order: { ...order, picked: ["b"] } }).primary).toBeNull();
    const done = stepPanelContent({ ...facts, order: { ...order, picked: ["b", "a"] } });
    expect(done.primary?.action).toEqual({ kind: "confirmPick" });
    expect(done.choices[0]?.sub).toContain("2");
  });
});

describe("a card's own choose one", () => {
  const chooseOne = {
    headline: "Hydra Bomber: choose one",
    card: "i9" as InstanceId,
    rulesText: "Choose to either take 2 damage or place 1 threat on the main scheme.",
    decider: null,
    rows: [
      { optionId: "0", label: "Take 2 damage", why: null },
      { optionId: "barred-1", label: "Exhaust an ally", why: "you control no ready ally" },
    ],
    picked: null,
  };

  it("lists every option in words, the barred one dimmed with why, and waits for a pick", () => {
    const content = stepPanelContent({ ...facts, chooseOne });
    expect(content.sentences).toBe(true);
    expect(content.choices.map((entry) => [entry.label, entry.enabled ?? true])).toEqual([
      ["Take 2 damage", true],
      ["Exhaust an ally", false],
    ]);
    expect(content.choices[1]!.sub).toContain("you control no ready ally");
    expect(content.primary?.enabled).toBe(false);
  });

  it("confirms the option picked", () => {
    const content = stepPanelContent({ ...facts, chooseOne: { ...chooseOne, picked: "0" } });
    expect(content.choices[0]!.selected).toBe(true);
    expect(content.primary).toMatchObject({ enabled: true, action: { kind: "confirmPick" } });
  });
});
