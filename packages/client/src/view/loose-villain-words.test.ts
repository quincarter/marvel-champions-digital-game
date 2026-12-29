import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@mc/engine";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import type { DefendOptionView } from "./defend-choice.js";
import {
  activationWords,
  attackOfActivation,
  boostNoteOf,
  whoDefendsOf,
  defenderLabel,
  defendMarkWords,
  defendPickLines,
  damageFigure,
  defendFacts,
  effectFirst,
} from "./loose-villain-words.js";
import type { ActivationBeat } from "./villain-walkthrough.js";

vi.mock("./names.js", () => ({
  cardName: (_game: unknown, id: string) => ({ rhino: "Rhino", merc: "Hydra Mercenary", hulk: "Hulk" })[id] ?? "Falcon",
  shortSeatName: () => "Hulk",
}));

describe("what a picked defender comes to", () => {
  const gameWith = (exhausted: boolean) => ({ instances: { v: { exhausted } } }) as unknown as GameState;
  const option = (exhausts: readonly string[]): DefendOptionView =>
    ({
      defenderInstanceId: "v",
      exhausts,
      damageRange: null,
      hpNow: null,
      hpAfterRange: null,
      damageTo: null,
      baseAtk: 2,
      defenseReduction: 0,
      consequences: [],
      reminders: [],
      tag: null,
    }) as unknown as DefendOptionView;

  it("says what the defend exhausts, and tells one who stays ready from one exhausted before", () => {
    expect(defendPickLines(option(["v"]), gameWith(false), 0)).toContain("Exhausts Falcon");
    expect(defendPickLines(option([]), gameWith(false), 0)).toContain("Falcon stays ready");
    expect(defendPickLines(option([]), gameWith(true), 0)).toContain("Falcon is already exhausted");
  });
});

describe("the mark on a card that can defend", () => {
  const marked = (low: number, high: number) =>
    defendMarkWords({
      damageRange: { low: 2, high: 2 },
      hpAfterRange: { low, high },
      damageTo: null,
      consequences: [],
      defenseReduction: 0,
    } as unknown as DefendOptionView);

  it("still says that the defender falls once it is too small for the whole line", () => {
    const words = marked(0, 0);
    expect(words[0]!.split("\n")[0]).toBe("2 damage, defeated");
    expect(words.at(-2)).toBe("DEFEATED");
    expect(marked(3, 3)).toContain("2 damage");
    expect(marked(3, 3).at(-1)).toBe("2");
  });
});

describe("the sum in boxes", () => {
  const game = { mainScheme: { instanceId: "main" }, instances: {} } as unknown as GameState;
  const sumOf = (activation: object, on = game) =>
    activationWords(
      { enemyInstanceId: "e", boosts: [], defender: null, ...activation } as unknown as ActivationBeat,
      on,
      null,
      {
        counted: null,
        said: "",
      },
    ).sum;
  const attack = (damageDealt: number) =>
    sumOf({
      kind: "attack",
      resolved: { targetInstanceId: "h", baseAtk: 3, boostIcons: 2, defenseReduction: 1, damageDealt },
    });
  const scheme = (schemeInstanceId: string, on = game) =>
    sumOf(
      { kind: "scheme", resolved: { schemeInstanceId, baseSch: 1, boostIcons: 1, threatBonus: 0, threatPlaced: 2 } },
      on,
    );

  it("is left to the words where a card makes the result something else than the sum", () => {
    expect(attack(4)?.boxes.map((box) => box.value)).toEqual(["3", "2", "1", "4"]);
    expect(attack(0)).toBeNull();
    expect(attack(2)).toBeNull();
  });

  it("colors and names each number by what it is, in any language", () => {
    const hues = ["atk", "sch", "def", "total"];
    expect(attack(4)?.boxes.map((box) => box.hue)).toEqual(hues);
    expect(attack(4)?.boxes.map((box) => box.label)).toEqual(["ATK", "Boost", "DEF", "Damage"]);
    useSpanish();
    try {
      expect(attack(4)?.boxes.map((box) => box.hue)).toEqual(hues);
      expect(attack(4)?.boxes.map((box) => box.label)).toEqual(["ATQ", "Aumento", "DEF", "Daño"]);
    } finally {
      useEnglish();
    }
  });

  it("says which scheme the threat went on when that is not the only main scheme", () => {
    expect(scheme("main")?.note).toBeUndefined();
    expect(scheme("side")?.note).toBe("Threat on Falcon");
    const two = { ...game, extraMainSchemes: [{ instanceId: "other" }] } as unknown as GameState;
    expect(scheme("main", two)?.note).toBe("Threat on Falcon");
  });
});

describe("an answer beside its picture", () => {
  const option = (over: object) =>
    ({
      damageRange: { low: 2, high: 5 },
      hpAfterRange: { low: 4, high: 7 },
      damageTo: null,
      hpLine: "Now 9 of 9 HP",
      costLine: "Exhausts Vision",
      tag: null,
      consequences: [],
      consequencesShort: "",
      defeatAt: null,
      reminders: [],
      ...over,
    }) as unknown as DefendOptionView;

  it("gives the damage as a number, and says first when that defeats them", () => {
    expect(damageFigure(option({}))).toBe("2–5");
    expect(damageFigure(option({ damageRange: { low: 1, high: 1 } }))).toBe("1");
    expect(defendFacts(option({}))).toEqual(["Now 9 of 9 HP", "Exhausts Vision"]);
    expect(defendFacts(option({ costLine: "Exhausts Spider-Man (Peter Parker) · DEF 3." }))[1]).toBe(
      "Exhausts Spider-Man · DEF 3.",
    );
    expect(defendFacts(option({ hpAfterRange: { low: -3, high: 0 } }))[0]).toContain("defeated");
  });

  it("keeps the keywords and the defeat threshold on the answer", () => {
    const facts = defendFacts(option({ consequencesShort: "Tough", defeatAt: 9 }));
    expect(facts[1]).toMatch(/^Tough · .*9/);
  });

  it("names the card the damage was sent to, never the defender", () => {
    const sent = option({ hpAfterRange: { low: 0, high: 0 }, damageTo: "Hydra Mercenary" });
    expect(damageFigure(sent)).toBeNull();
    expect(defendFacts(sent)[0]).toBe("Hydra Mercenary takes 2–5");
  });
});

describe("the attack as a picture", () => {
  const game = { players: [{ playerId: "p1", identity: { instanceId: "hulk" } }] } as unknown as GameState;
  const attack = (over: object): ActivationBeat =>
    ({
      kind: "attack",
      enemyInstanceId: "rhino",
      attackedPlayerId: "p1",
      boosts: [],
      defender: null,
      ...over,
    }) as never;
  const resolved = { targetInstanceId: "hulk", baseAtk: 5, boostIcons: 0, defenseReduction: 0, damageDealt: 5 };

  it("points at the hero attacked, then at who defends, with no number until it is worked out", () => {
    const drawn = attackOfActivation(attack({}), game);
    expect(drawn).toMatchObject({ attacker: { name: "Rhino" }, target: { name: "Hulk" }, figure: null });
    const defended = attack({ defender: { instanceId: "falcon" } });
    expect(attackOfActivation(defended, game).target).toEqual({ instanceId: "falcon", name: "Falcon" });
  });

  it("lands on whoever takes the damage, when an interrupt sent it elsewhere", () => {
    expect(attackOfActivation(attack({ resolved }), game)).toMatchObject({ target: { name: "Hulk" }, figure: "5" });
    const sent = attack({ resolved: { ...resolved, damageTo: "merc" } });
    expect(attackOfActivation(sent, game)).toMatchObject({ target: { name: "Hydra Mercenary" }, figure: "5" });
  });

  it('says "You defend" only of the hero attacked', () => {
    const by = (defenderInstanceId: string | null) => ({ defenderInstanceId }) as unknown as DefendOptionView;
    const labels = [null, "hulk", "falcon"].map((who) => defenderLabel(by(who), "hulk" as never, game));
    expect(labels).toEqual(["Take the hit", "You defend", "Falcon defends"]);
  });
});

describe("a card's words from what it does on", () => {
  it.each([
    ["Hero Interrupt: When the villain initiates an attack against you, draw 1 card.", "… draw 1 card."],
    ["Interrupción de Héroe: cuando el Villano inicie un ataque contra ti, roba 1 carta.", "… roba 1 carta."],
    [
      "Hero Interrupt (defense): When you would take damage, prevent it.\nMax 1 per turn.",
      "… prevent it.\nMax 1 per turn.",
    ],
  ])("leaves out when it may be used: %s", (text, effect) => {
    expect(effectFirst(text)).toBe(effect);
  });

  it.each([
    "Response: After you attack, thwart, or defend, draw 1 card.",
    "When you attack, or defend, draw 1 card.",
    "Discard this card: draw 1 card.",
    "When Defeated: The defeating player places 2 counters, then heals 6 damage.",
  ])("keeps the words where that is not plain: %s", (text) => {
    expect(effectFirst(text)).toBe(text);
  });
});

describe("a boost card turned up", () => {
  const boost = (cancelled: "icons" | "ability" | "discarded" | null) => ({ boostIcons: 2, cancelled }) as never;

  it("adds no icons once they are cancelled or the card is discarded", () => {
    expect(boostNoteOf("Charge", boost(null))).toMatch(/^Charge · .*2/);
    expect(boostNoteOf("Charge", boost("ability"))).toMatch(/2/);
    expect(boostNoteOf("Charge", boost("icons"))).toMatch(/0/);
    expect(boostNoteOf("Charge", boost("discarded"))).toMatch(/0/);
  });
});

describe("who defends", () => {
  const game = { players: [{ playerId: "p1" }], instances: {} } as unknown as GameState;

  it('names an effect\'s attack off the question, before the walkthrough has one, and says "you"', () => {
    const asked = { enemyInstanceId: "rhino", targetPlayerId: "p1" } as never;
    const words = whoDefendsOf(game, asked, "p1" as never, null);
    expect(words).toContain("attacks you. Who defends?");
  });
});
