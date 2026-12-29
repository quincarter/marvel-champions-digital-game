import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { stepPanelContent, stepPanelNeedsOf, type StepFacts, type StepInterrupt } from "./loose-villain-panel-model.js";

const id = (value: string): InstanceId => value as InstanceId;

const facts: StepFacts = {
  happening: { headline: "Rhino attacks you", lines: ["Damage 2"], card: id("rhino") },
  attack: null,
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
  options: [
    { optionId: "a", instanceId: id("backflip"), action: "Play Backflip", tags: ["Event"], rulesText: "Prevent it." },
  ],
  picks: [],
  headline: "Backflip",
  windowTitle: "Your interrupt window",
  seat: null,
  costWarning: null,
  hp: null,
  cardName: "Backflip",
};
const two: StepInterrupt = {
  ...interrupt,
  options: [
    ...interrupt.options,
    { optionId: "b", instanceId: id("sense"), action: "Use Spider-Sense", tags: ["Event"], rulesText: "Prevent it." },
  ],
};

describe("stepPanelContent", () => {
  it("shortens an interrupt's words to what it does, and never an enemy's, whose order hangs on when", () => {
    const text = "Forced Response: After Rhino attacks you, discard 1 card.";
    const offered = { ...interrupt, options: [{ ...interrupt.options[0]!, rulesText: text }] };
    expect(stepPanelContent({ ...facts, interrupt: offered }).offer?.brief).toBe("… discard 1 card.");
    const options = [{ optionId: "o", instanceId: id("rhino"), name: "Rhino", rulesText: text }];
    const order = { options, picked: [], min: 1, max: 1, headline: "", schemes: false, line: "", decider: null };
    const [tile] = stepPanelContent({ ...facts, order: order as never }).choices;
    expect(tile?.tile).toMatchObject({ text });
    expect(tile?.tile?.brief).toBeUndefined();
  });

  it("pictures the card being revealed where an interrupt answers it, unless a cost must be read first", () => {
    const revealing = { ...facts, attack: null, happening: { ...facts.happening, card: id("treachery") } };
    const needs = (over: Partial<StepInterrupt>) =>
      stepPanelNeedsOf(stepPanelContent({ ...revealing, interrupt: { ...interrupt, ...over } }));
    expect(needs({})).toMatchObject({ card: true, named: false });
    expect(needs({ costWarning: "You would not pay." }).card).toBe(false);
    expect(needs({ seat: "Hulk" }).named).toBe(true);
  });

  it("answers one interrupt at once, with a way to let it resolve", () => {
    const content = stepPanelContent({ ...facts, interrupt });
    expect(content.choices).toEqual([]);
    expect(content.offer).toMatchObject({ card: "backflip", tags: ["Event"], text: "Prevent it." });
    expect(content.primary?.action).toEqual({ kind: "resolve", optionIds: ["a"] });
    expect(content.primary?.primary).toBeUndefined();
    expect(content.second?.action).toEqual({ kind: "resolve", optionIds: [] });
  });

  it("picks among several before it confirms", () => {
    const none = stepPanelContent({ ...facts, interrupt: two });
    expect(none.choices.map((c) => c.action.kind)).toEqual(["togglePick", "togglePick"]);
    expect(none.choices.map((c) => c.tile?.card)).toEqual(["backflip", "sense"]);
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

  describe("what an answer prevents", () => {
    const hp = { targetName: "Spider-Man", now: 10, ifResolves: 7, withInterrupt: 10 };
    const taken = { ifResolves: 3, withInterrupt: 0, targetName: "Spider-Man", ownHero: true };
    const saving = { hp, taken };
    const all = { incoming: 3, prevented: 3 };
    const offering = (over: Partial<StepInterrupt["options"][number]>, more: Partial<StepInterrupt> = {}) =>
      stepPanelContent({
        ...facts,
        interrupt: { ...interrupt, options: [{ ...interrupt.options[0]!, ...over }], hp, ...more },
      });

    it("is on the card's plate, with the damage each press comes to under it", () => {
      const content = offering({ saves: saving, prevents: all });
      expect(content.offer?.stamp).toBe("Prevents 3 damage");
      expect([content.primary?.note?.[0], content.second?.note?.[0]]).toEqual(["Take 0 damage", "Take 3 damage"]);
      expect(content.lines[0]).toBe("Spider-Man: 10 HP now · 7 HP if it resolves");
    });

    it("wears no plate where nothing of the damage can be prevented", () => {
      const none = { hp: { ...hp, withInterrupt: 7 }, taken: { ...taken, withInterrupt: 3 } };
      expect(
        offering({ saves: none, prevents: { incoming: 3, prevented: 0 } }, { hp: none.hp }).offer?.stamp,
      ).toBeFalsy();
    });

    it("says how much of the damage, and the health it leaves, where it prevents a part", () => {
      const part = { hp: { ...hp, withInterrupt: 8 }, taken: { ...taken, withInterrupt: 2 } };
      const content = offering({ saves: part, prevents: { incoming: 3, prevented: 1 } }, { hp: part.hp });
      expect(content.offer?.stamp).toBe("Prevents 1 of 3 damage");
      expect([content.primary?.note?.[0], content.second?.note?.[0]]).toEqual(["Take 2 damage", "Take 3 damage"]);
      expect(content.lines[0]).toBe("Spider-Man: 10 HP now · 7 HP if it resolves · 8 HP with Backflip");
    });

    it("gives a lethal hit's whole damage, not the hit points it can still take", () => {
      const low = { targetName: "Spider-Man", now: 2, ifResolves: 0, withInterrupt: 0 };
      const lethal = { hp: low, taken: { ...taken, ifResolves: 5, withInterrupt: 2 } };
      const content = offering({ saves: lethal, prevents: { incoming: 5, prevented: 3 } }, { hp: low });
      expect([content.primary?.note?.[0], content.second?.note?.[0]]).toEqual(["Take 2 damage", "Take 5 damage"]);
      expect(content.offer?.stamp).toBe("Prevents 3 of 5 damage");
    });

    it("says whose damage it is where that is not the player's hero", () => {
      const ally = { hp, taken: { ...taken, targetName: "Black Cat", ownHero: false } };
      const content = offering({ saves: ally, prevents: all });
      expect(content.second?.note).toEqual(["Black Cat takes 3 damage", "3 damage"]);
      useSpanish();
      try {
        expect(offering({ saves: ally }).second?.note).toEqual(["Black Cat recibe 3 de daño", "3 de daño"]);
      } finally {
        useEnglish();
      }
    });

    it("puts no number on a press where the engine cannot say what is taken", () => {
      const content = offering({ saves: { hp: null, taken: null } }, { hp: null });
      expect([content.primary?.note, content.second?.note]).toEqual([undefined, undefined]);
    });

    it("is left out where the engine cannot say", () => {
      const content = offering({ saves: null }, { hp: null });
      expect(content.offer?.stamp).toBeUndefined();
      expect([content.primary?.note?.[0], content.second?.note?.[0]]).toEqual([undefined, undefined]);
      expect(stepPanelNeedsOf(content).stamped).toBe(false);
    });

    it("is on each of several answers that prevents, and on no other", () => {
      const options = [{ ...two.options[0]!, saves: saving, prevents: all }, two.options[1]!];
      const content = stepPanelContent({ ...facts, interrupt: { ...two, options, hp } });
      expect(content.choices.map((choice) => choice.tile?.stamp)).toEqual(["Prevents 3 damage", undefined]);
      expect(content.second?.note?.[0]).toBe("Take 3 damage");
      expect(stepPanelNeedsOf(content).stamped).toBe(true);
    });
  });

  it("keeps the attack as the headline of a window, and says after it what the window is about", () => {
    const attack = {
      kind: "attack",
      attacker: { instanceId: id("rhino"), name: "Rhino" },
      target: null,
      figure: "2",
      boost: null,
    } as const;
    const asked = { ...interrupt, headline: "You are about to take 2 damage" };
    const content = stepPanelContent({ ...facts, attack, interrupt: asked });
    expect(content.headline).toBe("Rhino attacks you");
    expect(content.lines).toEqual(["Damage 2", "You are about to take 2 damage"]);
    // The sum in its boxes already comes to that damage, so the room goes to the health at stake.
    const sum = { boxes: [], ops: [], words: "Damage 2" };
    const summed = stepPanelContent({
      ...facts,
      attack,
      happening: { ...facts.happening, landing: true, sum },
      interrupt: { ...asked, hp: { targetName: "Spider-Man", now: 10, ifResolves: 8, withInterrupt: 10 } },
    });
    expect(summed.lines).toEqual(["Spider-Man: 10 HP now · 8 HP if it resolves", "Damage 2"]);
    // With no attack on show the window's own words are the headline.
    expect(stepPanelContent({ ...facts, interrupt: asked }).headline).toBe("You are about to take 2 damage");
  });

  it("never makes a press that leaves a cost unpaid the default", () => {
    const content = stepPanelContent({ ...facts, interrupt: { ...interrupt, costWarning: "You would not pay." } });
    expect(content.primary?.primary).toBe(false);
    expect(content.lines).toContain("You would not pay.");
    const attack = { kind: "attack", attacker: { instanceId: id("r"), name: "Rhino" }, target: null } as const;
    const pictured = { ...facts, attack: { ...attack, figure: null, boost: null } };
    // The warning is read before anything is pressed: it takes the picture's room.
    expect(stepPanelContent({ ...pictured, interrupt }).attack).not.toBeNull();
    expect(stepPanelContent({ ...pictured, interrupt: { ...interrupt, costWarning: "Unpaid." } }).attack).toBeNull();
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

  it("shows each defender with its card and damage, and confirms once one is picked", () => {
    const option = { optionId: "d", label: "Vision defends", card: id("vision"), amount: "2", facts: ["Tough"] };
    const defend = {
      headline: "Shocker attacks you",
      card: id("shocker"),
      options: [{ ...option, lines: ["ATK 2 - DEF 0 = 2 damage"] }],
      lines: ["Forced Interrupt"],
      more: ["Nothing playable in hand right now."],
    };
    const before = stepPanelContent({ ...facts, defend: { ...defend, picked: null } });
    expect(before.primary?.enabled).toBe(false);
    expect([before.lines, before.more]).toEqual([defend.lines, defend.more]);
    expect(before.choices[0]?.tile).toMatchObject({ card: "vision", figure: { value: "2" }, facts: ["Tough"] });
    const after = stepPanelContent({ ...facts, defend: { ...defend, picked: "d" } });
    expect(before.primary?.label).toBe("Pick one");
    expect(after.primary).toMatchObject({ enabled: true, label: "Vision defends" });
    expect(after.lines).toEqual(["Forced Interrupt", "ATK 2 - DEF 0 = 2 damage"]);
  });

  it("asks the question itself while a decision is held", () => {
    const gate = { kind: "decision", title: "Your decision", cardInstanceId: null, waiting: false } as const;
    const held = stepPanelContent({ ...facts, gate: { ...gate, text: "Declare your defender\n• Vision" } });
    expect([held.headline, held.lines]).toEqual(["Declare your defender", ["Your decision"]]);
    // A rule that hands the decision to someone is told under the question, never in its place.
    const rule = stepPanelContent({
      ...facts,
      gate: {
        ...gate,
        title: "Ana decides",
        text: "As first player, you pick the target\nChoose an enemy\n• Vision",
        ask: { decider: "As first player, you pick the target", question: "Choose an enemy" },
      },
    });
    expect([rule.headline, rule.lines]).toEqual([
      "Choose an enemy",
      ["As first player, you pick the target", "Ana decides"],
    ]);
  });

  it("leaves an order to Start or ANSWER while the phase has not got to it", () => {
    const order = {
      options: [{ optionId: "a", instanceId: id("a"), name: "Sandman", rulesText: "" }],
      picked: [],
      min: 1,
      max: 1,
      headline: "Choose a minion to activate",
      line: "",
      decider: null,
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
    // The attack before it is over: neither its words nor its card stand under the question.
    expect([held.lines, held.card]).toEqual([[], null]);
  });

  it("confirms an order once every enemy has its number", () => {
    const options = [
      { optionId: "a", instanceId: id("a"), name: "Sandman", rulesText: "" },
      { optionId: "b", instanceId: id("b"), name: "Shocker", rulesText: "" },
    ];
    const order = { options, min: 2, max: 2, headline: "Order the minions", line: "", decider: null };
    expect(stepPanelContent({ ...facts, order: { ...order, picked: ["b"] } }).primary?.enabled).toBe(false);
    const done = stepPanelContent({ ...facts, order: { ...order, picked: ["b", "a"] } });
    expect(done.primary).toMatchObject({ enabled: true, action: { kind: "confirmPick" } });
    expect(done.choices[0]?.tile?.facts?.join()).toContain("2");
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
    expect(content.primary).toMatchObject({ enabled: true, label: "Take 2 damage", action: { kind: "confirmPick" } });
  });
});
