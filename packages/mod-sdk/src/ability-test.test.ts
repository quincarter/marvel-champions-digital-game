import type { GameEvent } from "@mc/engine";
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

/**
 * Extra seats (`players`) and acting as one (`t.as`). RRG 1.8 "Player Turn" (pp. 34-35): the players take their turns
 * one at a time, in player order from the first player; "Action" (p. 6): an action ability may be triggered by request
 * during another player's turn, everything else is the active player's alone. "Engaged" (p. 16): a minion engaged
 * with a player attacks that player in the villain phase.
 */
describe("abilityTest with more seats", () => {
  it("seats p2 on the first free Core precon, with its own empty hand, deck and play area", () => {
    const t = abilityTest(pack, { players: [{}] });
    expect(t.players).toEqual(["p1", "p2"]);
    const p2 = t.as("p2");
    expect(p2.player).toBe("p2");
    expect(t.as(2).player, "a seat number names the same seat").toBe("p2");
    expect(String(t.instance(t.identity).cardId)).toBe("x.tiny-pack.01a");
    expect(String(t.instance(t.identityOf("p2")).cardId)).toBe("01001a");
    expect(p2.identity).toBe(t.identityOf(2));
    expect(p2.hands.hand).toEqual([]);
    expect(p2.hands.deck.length).toBeGreaterThan(0);

    const mine = t.hand("02");
    const theirs = p2.hand("02");
    const ally = p2.inPlay("01058");
    expect(t.hands.hand).toEqual([mine]);
    expect(p2.hands.hand).toEqual([theirs]);
    expect(t.zone(ally)).toMatchObject({ kind: "playArea", playerId: "p2" });
    expect(t.instance(ally).controllerId).toBe("p2");
    expect(t.state, "both handles share one state").toBe(p2.state);
    expect(() => t.as("p3")).toThrow(/no seat "p3"/);
  });

  it("sets a seat's own form, hero and deck, and refuses a fifth seat", () => {
    const t = abilityTest(pack, { players: [{ deck: "core-iron-man-aggression", form: "alterEgo" }, {}] });
    expect(String(t.instance(t.identityOf(2)).cardId)).toBe("01029a");
    expect(t.state.players[1]!.identity.form).toBe("alterEgo");
    expect(t.state.players[0]!.identity.form).toBe("hero");
    // Seat 3's default skips the heroes already seated (Test Hero is not a Core hero; Iron Man is p2's).
    expect(String(t.instance(t.identityOf(3)).cardId)).toBe("01001a");
    expect(() => abilityTest(pack, { players: [{}, {}, {}, {}] })).toThrow(/at most 4/);
  });

  it("an encounter minion put in play for p2 is engaged with p2 and attacks p2 in the villain phase", () => {
    const t = abilityTest(pack, { players: [{}] });
    const p2 = t.as("p2");
    const minion = p2.encounterInPlay("01101");
    expect(t.zone(minion)).toMatchObject({ kind: "playArea", playerId: "p2" });
    expect(t.instance(minion).engagedWith).toBe("p2");

    expect(t.activePlayer).toBe("p1");
    expect(p2.rejection({ type: "endTurn", playerId: p2.player }), "not p2's turn yet").toMatch(/active/);
    t.endTurn().answerAll();
    expect(t.activePlayer, "p1's turn ended, p2's began").toBe("p2");
    p2.endTurn().answerAll();
    const attacks = t.eventsOf("attackResolved") as Extract<GameEvent, { type: "attackResolved" }>[];
    expect(attacks.some((a) => a.enemyInstanceId === minion && a.targetInstanceId === p2.identity)).toBe(true);
  });

  it("ends each seat's turn in order, and the first player token passes to p2 for the next round", () => {
    const t = abilityTest(pack, { players: [{}] });
    t.endTurn().answerAll();
    t.as("p2").endTurn().answerAll();
    expect(t.state.players.every((p) => !p.eliminated)).toBe(true);
    expect(t.eventsOf("firstPlayerChanged")).toEqual([{ type: "firstPlayerChanged", playerId: "p2" }]);
    expect(t.state.round).toBe(2);
    expect(t.activePlayer, "round 2 starts with the new first player").toBe("p2");
  });

  it("p2 plays an event on its turn, and the prompt it raises is p2's and answered by label", () => {
    const t = abilityTest(pack, { players: [{}] });
    t.endTurn();
    expect(t.activePlayer).toBe("p2");
    const p2 = t.as(2);
    p2.giveResources(1);
    const rally = p2.hand("02");
    const side = t.encounterInPlay("01107", 3);
    t.setThreat(t.mainScheme, 4);
    expect(p2.canPlay(rally)).toBe(true);
    p2.play(rally);
    expect(t.prompt?.playerId).toBe("p2");
    const label = t.state.pendingChoice!.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === side)!.label;
    t.answer(label);
    expect(t.prompt).toBeNull();
    expect(t.threat(side)).toBe(1);
    expect(t.zone(rally)).toMatchObject({ kind: "discard", playerId: "p2" });
  });

  it("p2 plays an Action event during p1's turn, by request", () => {
    const t = abilityTest(pack, { players: [{}] });
    const p2 = t.as("p2");
    p2.giveResources(1);
    const rally = p2.hand("02");
    t.setThreat(t.mainScheme, 5);
    expect(t.activePlayer).toBe("p1");
    expect(p2.canPlay(rally)).toBe(true);
    p2.play(rally).answerAll();
    expect(t.threat(t.mainScheme)).toBe(3);
    expect(p2.hands.hand).toEqual([]);
  });
});
