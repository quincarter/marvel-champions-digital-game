import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import {
  boostSpotlightAt,
  boostSpotlightOf,
  flightPointAt,
  spotlightCardRect,
  SPOTLIGHT_INTRO_MS,
  SPOTLIGHT_OUTRO_MS,
  autoSpotlightHoldMs,
  spotlightEndAt,
  spotlightFrameAt,
  openActivationsOf,
  turnBoostSpotlightsOf,
  type SpotlightNames,
  type SpotlightTiming,
} from "./boost-spotlight.js";
import type { ActivationBeat, BoostCardBeat, WalkthroughBeat } from "./villain-walkthrough.js";

const id = (value: string): InstanceId => value as InstanceId;

const names: SpotlightNames = {
  nameOf: (card) =>
    (
      {
        rhino: "Rhino",
        "main-scheme": "The Break-In!",
        "side-scheme": "Breakout",
        "hydra-goon": "Hydra Mercenary",
      } as Record<string, string>
    )[card] ?? card,
  // Tiger Shark prints "[star] Boost: Give the villain a tough status card."; the others are icons only.
  printsBoost: (card) => card === "tiger-shark",
};

const boost = (
  instanceId: string,
  boostIcons: number,
  cancelled: BoostCardBeat["cancelled"] = null,
): BoostCardBeat => ({
  instanceId: id(instanceId),
  boostIcons,
  cancelled,
});

const attack = (boosts: BoostCardBeat[]): ActivationBeat =>
  ({
    kind: "attack",
    enemyInstanceId: id("rhino"),
    attackedPlayerId: "p1",
    boosts,
    defender: { instanceId: null, declined: false },
    resolved: null,
  }) as unknown as ActivationBeat;

const scheme = (boosts: BoostCardBeat[]): ActivationBeat =>
  ({
    kind: "scheme",
    enemyInstanceId: id("rhino"),
    playerId: "p1",
    boosts,
    resolved: null,
  }) as unknown as ActivationBeat;

const resolvedOn = (activation: ActivationBeat, schemeInstanceId: string): ActivationBeat =>
  ({
    ...activation,
    resolved: { schemeInstanceId: id(schemeInstanceId), baseSch: 1, boostIcons: 1, threatBonus: 0, threatPlaced: 2 },
  }) as unknown as ActivationBeat;

const flip = (card: string, activation: ActivationBeat): WalkthroughBeat =>
  ({ id: `flip-${card}`, text: "", pause: null, activation, boostInstanceId: id(card) }) as WalkthroughBeat;

const plain = (text: string): WalkthroughBeat => ({ id: text, text, pause: null, activation: null });

describe("boostSpotlightOf (#1388)", () => {
  test("an attack's boost card says what it adds to the enemy's attack and points at the enemy", () => {
    const spot = boostSpotlightOf(flip("goon", attack([boost("goon", 2)])), 3, names)!;
    expect(spot.amount).toBe("2");
    expect(spot.adds).toBe(true);
    expect(spot.line).toBe("Boost icons for Rhino's attack");
    expect(spot.abilityLine).toBeNull();
    expect(spot.target).toEqual({ kind: "attack", instanceId: "rhino" });
  });

  test("a scheme's boost card points at the scheme its resolution put the threat on, and names it", () => {
    const boosts = [boost("goon", 1)];
    const later = [plain("threat"), { ...plain("resolved"), activation: resolvedOn(scheme(boosts), "main-scheme") }];
    const spot = boostSpotlightOf(flip("goon", scheme(boosts)), 3, names, later)!;
    expect(spot.line).toBe("Boost icons for Rhino's scheme, on The Break-In!");
    expect(spot.target).toEqual({ kind: "scheme", instanceId: "main-scheme" });
  });

  test("a scheme redirected to another scheme names that scheme, not the main scheme (Wrecking Crew, several main schemes)", () => {
    const boosts = [boost("goon", 1)];
    const later = [{ ...plain("resolved"), activation: resolvedOn(scheme(boosts), "side-scheme") }];
    const spot = boostSpotlightOf(flip("goon", scheme(boosts)), 3, names, later)!;
    expect(spot.line).toBe("Boost icons for Rhino's scheme, on Breakout");
    expect(spot.target).toEqual({ kind: "scheme", instanceId: "side-scheme" });
  });

  test("a scheme whose resolution is not known yet names no scheme and sends the number nowhere", () => {
    const spot = boostSpotlightOf(flip("goon", scheme([boost("goon", 1)])), 3, names)!;
    expect(spot).toMatchObject({ line: "Boost icons for Rhino's scheme", adds: false, amount: "1" });
    expect(spot.target.kind).toBe("unknown");
  });

  test("only this activation's own beats say where: a later activation, or the card dealt again, is not read", () => {
    const boosts = [boost("goon", 1)];
    const nextActivation = { ...plain("next"), activation: resolvedOn(scheme([boost("other", 1)]), "main-scheme") };
    const after = { ...plain("after"), activation: resolvedOn(scheme(boosts), "side-scheme") };
    expect(boostSpotlightOf(flip("goon", scheme(boosts)), 3, names, [nextActivation, after])!.target.kind).toBe(
      "unknown",
    );
    const dealtAgain = flip("goon", scheme(boosts));
    expect(boostSpotlightOf(flip("goon", scheme(boosts)), 3, names, [dealtAgain, after])!.target.kind).toBe("unknown");
  });

  test("a card with no icons, or icons that no longer count, adds nothing and does not fly", () => {
    const none = boostSpotlightOf(flip("goon", attack([boost("goon", 0)])), 3, names)!;
    expect(none).toMatchObject({ amount: "0", adds: false, line: "No boost icons" });
    const cancelled = boostSpotlightOf(flip("goon", attack([boost("goon", 2, "icons")])), 3, names)!;
    expect(cancelled).toMatchObject({ amount: "0", adds: false, line: "Its boost icons don't count" });
  });

  test("a card with a Boost ability says the ability resolves first, and its number does not fly ahead of it", () => {
    const spot = boostSpotlightOf(flip("tiger-shark", attack([boost("tiger-shark", 1)])), 3, names)!;
    expect(spot.adds).toBe(false);
    expect(spot.abilityLine).toBe("★ Its Boost ability resolves first, then its icons count");
    const cancelled = attack([boost("tiger-shark", 1, "ability")]);
    expect(boostSpotlightOf(flip("tiger-shark", cancelled), 3, names)!.abilityLine).toBeNull();
  });

  test("a beat that turned no boost card faceup has no spotlight", () => {
    expect(boostSpotlightOf(plain("Rhino attacks"), 1, names)).toBeNull();
  });
});

describe("boostSpotlightAt (#1388)", () => {
  const beats = [plain("activates"), flip("goon", attack([boost("goon", 2)])), plain("hit")];

  test("plays on the flip's beat, once", () => {
    expect(boostSpotlightAt(beats, 1, new Set(), names)).toBeNull();
    const spot = boostSpotlightAt(beats, 2, new Set(), names)!;
    expect(spot.card).toBe("goon");
    expect(boostSpotlightAt(beats, 2, new Set([spot.key]), names)).toBeNull();
    expect(boostSpotlightAt(beats, 3, new Set(), names)).toBeNull();
  });

  test("plays on the last beat known too, unlike the hold", () => {
    expect(boostSpotlightAt(beats.slice(0, 2), 2, new Set(), names)).not.toBeNull();
  });

  test("the same card flipped again later in the phase is a new flip", () => {
    const again = [...beats, flip("goon", attack([boost("goon", 1)]))];
    const first = boostSpotlightAt(again, 2, new Set(), names)!;
    expect(boostSpotlightAt(again, 4, new Set([first.key]), names)).not.toBeNull();
  });
});

describe("spotlightFrameAt", () => {
  // Auto at 2s: 700ms in, 650ms read, 650ms out.
  const auto: SpotlightTiming = { holdMs: autoSpotlightHoldMs(2), releaseMs: null };
  const waiting: SpotlightTiming = { holdMs: null, releaseMs: null };

  test("Auto: opens, holds at full size, then flies the number and rings the target", () => {
    expect(spotlightEndAt(auto)).toBe(2000);
    const start = spotlightFrameAt(0, auto, true);
    expect(start).toMatchObject({ cardAlpha: 0, fly: null, land: null });
    const held = spotlightFrameAt(1000, auto, true);
    expect(held.cardScale).toBeCloseTo(1);
    expect(held.cardAlpha).toBeCloseTo(1);
    expect(held.textAlpha).toBeCloseTo(1);
    expect(held.fly).toBeNull();
    const flying = spotlightFrameAt(1600, auto, true);
    expect(flying.fly).toBeGreaterThan(0);
    expect(flying.fly).toBeLessThan(1);
    expect(spotlightFrameAt(2000, auto, true)).toMatchObject({ fly: 1, land: 1, cardAlpha: 0, backdrop: 0 });
  });

  test("comes up facedown and turns over before its number or words show", () => {
    const up = spotlightFrameAt(150, auto, true);
    expect(up.side).toBe("back");
    expect(up.textAlpha).toBe(0);
    expect(spotlightFrameAt(SPOTLIGHT_INTRO_MS - 20, auto, true).side).toBe("face");
    expect(spotlightFrameAt(SPOTLIGHT_INTRO_MS, auto, true)).toMatchObject({ side: "face", turnScaleX: 1 });
  });

  test("Click to continue holds the turned card until the click, then plays the same outro", () => {
    expect(spotlightEndAt(waiting)).toBe(Number.POSITIVE_INFINITY);
    const later = spotlightFrameAt(60_000, waiting, true);
    expect(later).toMatchObject({ fly: null, cardAlpha: 1, side: "face" });
    const clicked: SpotlightTiming = { holdMs: null, releaseMs: 5000 };
    expect(spotlightEndAt(clicked)).toBe(5000 + SPOTLIGHT_OUTRO_MS);
    expect(spotlightFrameAt(5000 + SPOTLIGHT_OUTRO_MS / 2, clicked, true).fly).toBeGreaterThan(0);
  });

  test("a click during the turn still lets the card finish turning before it goes", () => {
    expect(spotlightEndAt({ holdMs: null, releaseMs: 100 })).toBe(SPOTLIGHT_INTRO_MS + SPOTLIGHT_OUTRO_MS);
  });

  test("the Auto times run from 1.5s, the intro and outro alone, to 5s", () => {
    expect(autoSpotlightHoldMs(1.5)).toBe(1500 - SPOTLIGHT_INTRO_MS - SPOTLIGHT_OUTRO_MS);
    expect(spotlightEndAt({ holdMs: autoSpotlightHoldMs(5), releaseMs: null })).toBe(5000);
    expect(autoSpotlightHoldMs(1)).toBe(0);
  });

  test("a number with nowhere to go never flies", () => {
    expect(spotlightFrameAt(1700, auto, false)).toMatchObject({ fly: null, land: null });
  });
});

describe("spotlight geometry", () => {
  test("the flight starts on the card, ends on the target and bows upward between", () => {
    const from = { x: 0, y: 400, width: 0, height: 0 };
    const to = { x: 380, y: 380, width: 40, height: 40 };
    expect(flightPointAt(from, to, 0)).toEqual({ x: 0, y: 400 });
    expect(flightPointAt(from, to, 1)).toEqual({ x: 400, y: 400 });
    expect(flightPointAt(from, to, 0.5).y).toBeLessThan(400);
  });

  test("the card is centred at the card shape and fits a phone", () => {
    const view = { x: 0, y: 0, width: 375, height: 667 };
    const rect = spotlightCardRect(view, 96);
    expect(rect.x + rect.width / 2).toBeCloseTo(187.5);
    expect(rect.width / rect.height).toBeCloseTo(63 / 88);
    expect(rect.y + rect.height + 96).toBeLessThanOrEqual(667);
  });
});

describe("an activation an effect started (Stampede: 'Rhino attacks you')", () => {
  const provisional = (boosts: BoostCardBeat[]): ActivationBeat =>
    ({ ...scheme(boosts), provisional: true }) as unknown as ActivationBeat;

  test("takes its kind from the resolution further on, not the provisional scheme", () => {
    const beats = [
      plain("Stampede"),
      flip("sandman", provisional([boost("sandman", 2)])),
      { ...plain("Rhino attacks you"), activation: attack([boost("sandman", 2)]) },
    ];
    const spot = boostSpotlightAt(beats, 2, new Set(), names)!;
    expect(spot.target).toEqual({ kind: "attack", instanceId: "rhino" });
    expect(spot.line).toBe("Boost icons for Rhino's attack");
    expect(spot.adds).toBe(true);
  });

  test("with no resolution known yet, says only whose activation and sends the number nowhere", () => {
    const spot = boostSpotlightAt([flip("sandman", provisional([boost("sandman", 2)]))], 1, new Set(), names)!;
    expect(spot.target.kind).toBe("unknown");
    expect(spot.line).toBe("Boost icons for Rhino's activation");
    expect(spot.adds).toBe(false);
  });
});

describe("boost cards turned over outside the villain phase (#1404)", () => {
  const rhino = id("rhino");
  const goon = id("hydra-goon");
  const trigger = (
    kind: "attack" | "scheme",
    phase: "initiated" | "resolved" | "cancelled",
    enemy: InstanceId = rhino,
  ): GameEvent =>
    ({
      type: "triggerEvent",
      phase,
      event: { kind: kind === "attack" ? "enemyAttack" : "enemyScheme", enemyInstanceId: enemy },
    }) as unknown as GameEvent;
  const flipped = (card: string, boostIcons: number, enemy: InstanceId = rhino): GameEvent =>
    ({ type: "boostCardFlipped", enemyInstanceId: enemy, instanceId: id(card), boostIcons }) as unknown as GameEvent;
  const schemeResolved = (scheme: string, enemy: InstanceId = rhino): GameEvent =>
    ({ type: "schemeResolved", enemyInstanceId: enemy, schemeInstanceId: id(scheme) }) as unknown as GameEvent;
  const keyOf = (index: number): string => `turn:${index}`;

  test("an attack on a player's turn: each flip, keyed by where it is in the command, flies to the enemy's ATK", () => {
    const spots = turnBoostSpotlightsOf(
      [trigger("attack", "initiated"), flipped("shocker", 2), flipped("sandman", 1), trigger("attack", "resolved")],
      names,
      keyOf,
    );
    expect(spots.map((spot) => [spot.key, spot.card, spot.amount, spot.line, spot.adds])).toEqual([
      ["turn:1", "shocker", "2", "Boost icons for Rhino's attack", true],
      ["turn:2", "sandman", "1", "Boost icons for Rhino's attack", true],
    ]);
    expect(spots[0]!.target).toEqual({ kind: "attack", instanceId: rhino });
  });

  test("an attack that began in an earlier command (the defender's answer flips its card) still knows it is an attack", () => {
    // The defend choice's answer: the flip, and a Boost ability's choice opens before the attack resolves.
    const [spot] = turnBoostSpotlightsOf([flipped("shocker", 2)], names, keyOf, [
      { kind: "attack", enemyInstanceId: rhino },
    ]);
    expect(spot).toMatchObject({ line: "Boost icons for Rhino's attack", adds: true });
    expect(spot!.target).toEqual({ kind: "attack", instanceId: rhino });
  });

  test("a nested activation by another enemy takes its own flips, and the outer one keeps its own", () => {
    const spots = turnBoostSpotlightsOf(
      [
        trigger("attack", "initiated"),
        flipped("shocker", 2),
        trigger("scheme", "initiated", goon),
        flipped("sandman", 1, goon),
        schemeResolved("side-scheme", goon),
        trigger("scheme", "resolved", goon),
        flipped("vulture", 1),
        trigger("attack", "resolved"),
      ],
      names,
      keyOf,
    );
    expect(spots.map((spot) => [spot.card, spot.target.kind, spot.target.instanceId, spot.line])).toEqual([
      ["shocker", "attack", "rhino", "Boost icons for Rhino's attack"],
      ["sandman", "scheme", "side-scheme", "Boost icons for Hydra Mercenary's scheme, on Breakout"],
      ["vulture", "attack", "rhino", "Boost icons for Rhino's attack"],
    ]);
  });

  test("a resolution by the same enemy after its activation closed is not taken for it", () => {
    const spots = turnBoostSpotlightsOf(
      [
        flipped("shocker", 2),
        trigger("scheme", "initiated"),
        schemeResolved("side-scheme"),
        trigger("scheme", "resolved"),
      ],
      names,
      keyOf,
    );
    expect(spots[0]!.target.kind).toBe("unknown");
    expect(spots[0]!.line).toBe("Boost icons for Rhino's activation");
  });

  test("a scheme names the scheme its resolution put threat on, and one not resolved yet names none", () => {
    const [named] = turnBoostSpotlightsOf(
      [trigger("scheme", "initiated"), flipped("shocker", 2), schemeResolved("side-scheme")],
      names,
      keyOf,
    );
    expect(named!.line).toBe("Boost icons for Rhino's scheme, on Breakout");
    expect(named!.target).toEqual({ kind: "scheme", instanceId: id("side-scheme") });
    const [unresolved] = turnBoostSpotlightsOf([flipped("shocker", 2)], names, keyOf, [
      { kind: "scheme", enemyInstanceId: rhino },
    ]);
    expect(unresolved).toMatchObject({ line: "Boost icons for Rhino's scheme", adds: false });
    expect(unresolved!.target.kind).toBe("unknown");
  });

  test("a cancel in the same command and a Boost ability are told as in the villain phase", () => {
    const cancel = { type: "boostCancelled", instanceId: id("shocker"), scope: "icons" } as unknown as GameEvent;
    const [cancelled] = turnBoostSpotlightsOf(
      [trigger("attack", "initiated"), flipped("shocker", 2), cancel, trigger("attack", "resolved")],
      names,
      keyOf,
    );
    expect(cancelled).toMatchObject({ amount: "0", adds: false, line: "Its boost icons don't count" });
    const [shark] = turnBoostSpotlightsOf([trigger("attack", "initiated"), flipped("tiger-shark", 1)], names, keyOf);
    expect(shark).toMatchObject({
      adds: false,
      abilityLine: "★ Its Boost ability resolves first, then its icons count",
    });
  });

  test("an ignored boost card resolves no Boost ability: icons and all, or only its ability", () => {
    const ignored = (card: string, abilityOnly: boolean): GameEvent =>
      ({
        type: "boostIgnored",
        enemyInstanceId: rhino,
        instanceId: id(card),
        ...(abilityOnly ? { abilityOnly: true } : {}),
      }) as unknown as GameEvent;
    const [whole] = turnBoostSpotlightsOf(
      [trigger("attack", "initiated"), flipped("tiger-shark", 0), ignored("tiger-shark", false)],
      names,
      keyOf,
    );
    expect(whole).toMatchObject({ amount: "0", adds: false, abilityLine: null });
    const [ability] = turnBoostSpotlightsOf(
      [trigger("attack", "initiated"), flipped("tiger-shark", 1), ignored("tiger-shark", true)],
      names,
      keyOf,
    );
    // Its icons count as usual, and with no ability to wait for they fly to the ATK.
    expect(ability).toMatchObject({ amount: "1", adds: true, abilityLine: null });
  });

  test("a command that turned no boost card over has no spotlight", () => {
    expect(
      turnBoostSpotlightsOf([trigger("attack", "initiated"), trigger("attack", "resolved")], names, keyOf),
    ).toEqual([]);
  });

  test("the activations a game is in the middle of are its event frames past their interrupts, outermost first", () => {
    const frame = (kind: string, enemy: InstanceId, stage: string, cancelled = false) => ({
      kind: "event",
      stage,
      cancelled,
      event: { kind, enemyInstanceId: enemy },
    });
    const game = {
      stack: [
        // The attack's procedure frame, above its event frame: not counted twice.
        { kind: "enemyAttack", enemyInstanceId: rhino },
        frame("enemyAttack", rhino, "apply"),
        { kind: "playCard" },
        frame("enemyScheme", goon, "responses"),
        frame("enemyAttack", goon, "interrupts"),
        frame("enemyScheme", rhino, "apply", true),
      ],
    } as unknown as GameState;
    expect(openActivationsOf(game)).toEqual([
      { kind: "scheme", enemyInstanceId: goon },
      { kind: "attack", enemyInstanceId: rhino },
    ]);
  });

  test("an activation paused in its interrupt window is played out, flips and all, by the answer's command", () => {
    // The answer: the scheme's procedure, its flip and its resolution, with no "initiated" line (said before).
    const [spot] = turnBoostSpotlightsOf(
      [flipped("shocker", 2), schemeResolved("side-scheme"), trigger("scheme", "resolved")],
      names,
      keyOf,
      [{ kind: "scheme", enemyInstanceId: rhino }],
    );
    expect(spot!.target).toEqual({ kind: "scheme", instanceId: id("side-scheme") });
  });

  test("a bare cancelled line (a stunned activation) does not close the activation open around it", () => {
    const spots = turnBoostSpotlightsOf([trigger("attack", "cancelled"), flipped("shocker", 2)], names, keyOf, [
      { kind: "attack", enemyInstanceId: rhino },
    ]);
    expect(spots[0]!.target).toEqual({ kind: "attack", instanceId: rhino });
  });
});
