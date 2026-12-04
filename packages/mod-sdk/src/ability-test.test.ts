import { abilityTest } from "./ability-test.js";
import { tinyPack } from "./fixtures/load.js";

/**
 * The targeted ability test helper (issue #1185), run on the tiny fixture pack: Test Rally (`x.tiny-pack.02`), a Hero
 * Action event, cost 1: "Remove 2 threat from a scheme." RRG v1.8 "Action" (p. 6) and "Event" (p. 18): an event whose
 * play is a Hero Action is played during its controller's turn, in hero form (RRG "Hero Action": only in hero form),
 * and its cost is paid from the hand (RRG "Cost").
 */
const pack = await tinyPack();

describe("abilityTest on the tiny pack", () => {
  it("plays the event: pays its cost, removes 2 threat from the chosen scheme, and discards it", () => {
    const t = abilityTest(pack);
    t.giveResources(1);
    const rally = t.hand("02");
    t.setThreat(t.mainScheme, 5);
    expect(t.canPlay(rally)).toBe(true);

    t.play(rally);
    // The prompt (if any) picks the scheme to thwart; the main scheme is the only one on the table.
    t.answerAll();

    expect(t.threat(t.mainScheme)).toBe(3);
    expect(t.zoneKind(rally)).toBe("discard");
    expect(t.hands.hand, "the resource card paid for it").toEqual([]);
  });

  it("answers a prompt by label, and an unknown option fails with what was offered", () => {
    const t = abilityTest(pack);
    t.giveResources(1);
    const rally = t.hand("02");
    const side = t.encounterInPlay("01107", 3);
    t.setThreat(t.mainScheme, 4);
    t.play(rally);
    expect(t.prompt).not.toBeNull();
    expect(() => t.answer(/no such scheme/)).toThrow(/it offers:/);
    t.answer(t.state.pendingChoice!.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === side)!.label);
    expect(t.prompt).toBeNull();
    expect(t.threat(side)).toBe(1);
    expect(t.threat(t.mainScheme), "the other scheme is untouched").toBe(4);
  });

  it("a minion placed in play is engaged with the player, as a revealed one is; a side scheme stays in the villain area", () => {
    const t = abilityTest(pack);
    const minion = t.encounterInPlay("01101");
    expect(t.zoneKind(minion)).toBe("playArea");
    expect(t.state.instances[minion]!.engagedWith).toBe(t.player);
    expect(t.state.villainArea).not.toContain(minion);
    const side = t.encounterInPlay("01107", 2);
    expect(t.zoneKind(side)).toBe("villainArea");
  });

  it("names a pack ability by its slug, and a base card's ability as written", () => {
    const t = abilityTest(pack);
    expect(t.abilityIdOf("02.test-rally-action")).toBe("x.tiny-pack.02.test-rally-action");
    const base = Object.keys(t.deps.abilities).find((id) => !id.startsWith("x.") && id.includes("."))!;
    expect(t.abilityIdOf(base)).toBe(base);
  });

  it("does not offer the event in alter-ego form (Hero Action is hero form only)", () => {
    const t = abilityTest(pack, { form: "alterEgo" });
    t.giveResources(1);
    const rally = t.hand("02");
    expect(t.canPlay(rally)).toBe(false);
    expect(t.whyNot(rally)?.reason).toBe("wrong_form");
    expect(t.rejection(t.playCommand(rally))).toMatch(/form/i);
  });

  it("does not offer the event when its cost cannot be paid", () => {
    const t = abilityTest(pack);
    const rally = t.hand("02");
    t.setThreat(t.mainScheme, 5);
    expect(t.canPlay(rally)).toBe(false);
    expect(t.whyNot(rally)?.reason).toBe("insufficient_resources");
    expect(t.rejection(t.playCommand(rally, { pay: [] }))).toMatch(/insufficient_resources/);
  });

  it("puts an X, a wild declaration and cost picks on the play command", () => {
    const t = abilityTest(pack);
    t.giveResources(1);
    const rally = t.hand("02");
    const costChoices = { discard: [rally] } as never;
    const command = t.playCommand(rally, { x: 3, wildAs: ["mental"], costChoices, keywordAllocation: "full" });
    expect(command).toMatchObject({
      type: "playCard",
      cardInstanceId: rally,
      x: 3,
      wildAs: ["mental"],
      costChoices,
      keywordAllocation: "full",
    });
    const paid = t.playCommand(rally, { pay: [], x: 2 });
    expect(paid).toMatchObject({ payment: [], x: 2 });
    expect("wildAs" in paid).toBe(false);
  });

  it("changes form with a real command and reads the events", () => {
    const t = abilityTest(pack, { form: "alterEgo" });
    t.changeForm();
    expect(t.state.players[0]!.identity.form).toBe("hero");
    expect(t.eventsOf("formChanged").length).toBeGreaterThan(0);
  });
});
