import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import type { GameEvent } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { animationSoundCueMs } from "./animation-sounds.js";
import type { Beat } from "./beats.js";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import {
  afterStrike,
  BANNER_HELD_AT,
  burstY,
  DEAL_GAP_MS,
  LUNGE_HIT_MS,
  LUNGE_STRIKE_MS,
  DEFEAT_AFTER_HIT_MS,
  DEFEAT_LEAST_MS,
  boostsBetween,
  readRemaining,
  placesFor,
  defeatPose,
  leftBetween,
  liftAfterHits,
  motionStep,
  planVillainMotion,
  resolvedBetween,
  STILL_MS,
  type VillainBeatLike,
  type VillainMotionInput,
} from "./loose-villain-motion.js";
import { NUMBER_POP_MS } from "./number-pop.js";
import { DEFEND_AIM_AT, defenseBetween, hushedPlan, tintedStatus } from "./loose-villain-motion.js";
import { tableAt } from "./villain-replay.js";
import { appendWalkthrough, emptyWalkthrough, type Walkthrough } from "./villain-walkthrough.js";

const id = (value: string): InstanceId => value as InstanceId;
const seat = "p1" as PlayerId;

const table = (): GameState =>
  ({
    mainScheme: { instanceId: id("scheme") },
    players: [{ playerId: seat, identity: { instanceId: id("hero") } }],
  }) as unknown as GameState;

const hurt: Beat = { id: "0", anchor: id("hero"), text: "\u22123", tone: "damage" };

const input = (over: Partial<VillainMotionInput>): VillainMotionInput => ({
  activation: { enemy: id("rhino"), target: id("hero"), tone: "damage" },
  floats: [hurt],
  dealt: [],
  opening: false,
  still: false,
  ...over,
});

describe("what a villain phase step moves on loose cards", () => {
  it("holds the table until a lunge strikes, and only for a lunge", () => {
    const struck = planVillainMotion(input({}))!;
    expect(struck.releaseAt).toBe(LUNGE_HIT_MS);
    expect(struck.acts.find((act) => act.kind === "burst")).toMatchObject({ start: LUNGE_HIT_MS });
    // A Tough card leaving changes no number, and still waits for the blow.
    const tough: Beat = { ...hurt, text: "TOUGH", tone: "status" };
    expect(planVillainMotion(input({ floats: [tough] }))!.releaseAt).toBe(LUNGE_HIT_MS);
    expect(planVillainMotion(input({ activation: null }))!.releaseAt).toBe(0);
  });

  it("makes what is said on the next step wait for a lunge still to strike", () => {
    const told = planVillainMotion(input({ activation: null }))!;
    const waiting = afterStrike(told, 80);
    expect(waiting.acts[0]).toMatchObject({ start: 80, hit: 80 });
    expect(waiting.cues).toEqual([{ name: "villain-strike", at: 80 }]);
    expect(afterStrike(told, 0)).toBe(told);
  });

  it("sounds so that each sound's own moment meets what it is for, and one blow once", () => {
    const heard = planVillainMotion(input({ floats: [hurt, { ...hurt, id: "1" }], opening: true }))!.cues;
    expect(heard.map((cue) => cue.name)).toEqual(["phase-banner", "lunge", "villain-strike"]);
    const met = heard.map((cue) => cue.at + animationSoundCueMs(cue.name));
    expect(met).toEqual([BANNER_HELD_AT, LUNGE_HIT_MS, LUNGE_HIT_MS]);
  });

  it("only fades under reduced motion: nothing travels, holds the table or sounds", () => {
    const plan = planVillainMotion(
      input({ still: true, opening: true, dealt: [{ instanceId: id("card"), playerId: seat }] }),
    )!;
    expect(plan.acts.map((act) => act.kind)).toEqual(["burst"]);
    expect(plan.releaseAt).toBe(0);
    expect(plan.cues).toEqual([]);
  });

  it("deals the cards one after another", () => {
    const dealt = ["a", "b"].map((card) => ({ instanceId: id(card), playerId: seat }));
    const plan = planVillainMotion(input({ floats: [], activation: null, dealt }))!;
    expect(plan.acts.map((act) => act.start)).toEqual([0, DEAL_GAP_MS]);
  });
});

describe("an attack that is stopped, and the same enemy going again", () => {
  const attack = (target: string, damageDealt = 3) => ({ targetInstanceId: id(target), damageDealt });
  const first = attack("hero");
  const second = attack("ally");
  const said = (anchor: string, tone: Beat["tone"]): Beat => ({ id: "0", anchor: id(anchor), text: "", tone });
  const beat = (
    resolved: ReturnType<typeof attack>,
    eventType: VillainBeatLike["eventType"],
    ...floats: Beat[]
  ): VillainBeatLike => ({
    ...(eventType ? { eventType } : {}),
    floats,
    activation: { kind: "attack", enemyInstanceId: id("rhino"), attackedPlayerId: seat, resolved },
  });
  const beats = [
    beat(first, "attackResolved"),
    beat(first, "damagePrevented", said("hero", "status")),
    beat(second, "attackResolved"),
    beat(second, "damageDealt", said("ally", "damage")),
  ];

  it("strikes each on its own beat, at its own target", () => {
    const at = (index: number) => resolvedBetween(beats, index, index + 1, table())?.target ?? null;
    expect([0, 1, 2, 3].map(at)).toEqual([null, "hero", null, "ally"]);
  });
});

describe("the step an attack or a scheme strikes on, in real games' walkthroughs", () => {
  // Who is made to defend, by which of the offered options is taken.
  const GAMES = ["rhino", "klaw", "ultron"].flatMap((scenarioId) =>
    [1, 2].flatMap((seed) =>
      (["first", "last"] as const).map((picks) => ({ scenarioId, seed, picks, flip: seed === 2 || picks === "last" })),
    ),
  );

  it("strikes each resolution once, on the step its card is told what happened", async () => {
    let strikes = 0;
    let stopped = 0;
    let again = 0;
    for (const game of GAMES) {
      for (const walkthrough of await villainPhases(game)) {
        const beats = walkthrough.steps.flatMap((step) => step.beats);
        const struck: string[] = [];
        for (let to = 1; to <= beats.length; to++) {
          const activation = resolvedBetween(beats, to - 1, to, tableAt(walkthrough, to)!);
          if (!activation) continue;
          struck.push(activation.enemy);
          const floats = beats[to - 1]!.floats ?? [];
          const resolved = beats[to - 1]!.activation?.resolved as
            | { damageDealt?: number; threatPlaced?: number; targetInstanceId?: string }
            | null
            | undefined;
          // The beat still belongs to the activation: the lunge never waits for the enemy's next one.
          expect(resolved, `${game.scenarioId} ${game.seed} beat ${to - 1}`).toBeTruthy();
          expect(beats[to - 1]!.activation!.enemyInstanceId).toBe(activation.enemy);
          if (resolved!.targetInstanceId) expect(activation.target).toBe(resolved!.targetInstanceId);
          if ((resolved!.damageDealt ?? resolved!.threatPlaced ?? 0) > 0) {
            const said = floats.filter((float) => float.anchor === activation.target);
            if (!said.some((float) => float.tone === "damage" || float.tone === "threat")) stopped++;
          }
          strikes++;
        }
        const resolutions = new Set(beats.flatMap((beat) => beat.activation?.resolved ?? []));
        expect(struck.length).toBeLessThanOrEqual(resolutions.size);
        // Every resolution whose number was told on its own card struck.
        let seen: object | null = null;
        let expected = 0;
        for (const beat of beats) {
          const resolved = beat.activation?.resolved as
            | { targetInstanceId?: InstanceId; schemeInstanceId?: InstanceId }
            | null
            | undefined;
          const target = resolved?.targetInstanceId ?? resolved?.schemeInstanceId;
          if (!resolved || resolved === seen) continue;
          if (beat.floats?.some((float) => float.anchor === target)) {
            seen = resolved;
            expected++;
          }
        }
        expect(struck.length).toBeGreaterThanOrEqual(expected);
        again += struck.length - new Set(struck).size;
      }
    }
    // The games reach what broke before: a hit that was stopped, and an enemy that goes twice in one phase.
    expect(strikes).toBeGreaterThan(20);
    expect(stopped).toBeGreaterThan(0);
    expect(again).toBeGreaterThan(0);
  }, 120_000);
});

/** Each villain phase of a game's first rounds, folded as the villain phase scene folds it. */
async function villainPhases(game: {
  scenarioId: string;
  seed: number;
  picks: "first" | "last";
  flip: boolean;
}): Promise<Walkthrough[]> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: game.scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
    seed: game.seed,
  });
  const viewer = store.state.game!.players[0]!.playerId;
  const phases: Walkthrough[] = [];
  let walkthrough = emptyWalkthrough(store.state.game!.round);
  const flipped = new Set<string>();
  for (let step = 0; step < 200 && !store.state.game!.outcome && store.state.game!.round < 6; step++) {
    const legal = store.state.legal;
    if (!legal) break;
    if (legal.actions.kind === "choice") {
      const { choice } = legal.actions;
      const count = Math.max(choice.minSelections, Math.min(1, choice.maxSelections));
      const offered = game.picks === "first" ? choice.options : [...choice.options].reverse();
      await store.resolveChoice(offered.slice(0, count).map((o) => o.optionId));
    } else if (legal.actions.kind === "turn") {
      const active = (store.state.game!.step as { activePlayerId?: string }).activePlayerId ?? "";
      const kind: string = game.flip && !flipped.has(active) ? "changeForm" : "endTurn";
      const next =
        legal.actions.legal.find((entry) => entry.action.kind === kind) ??
        legal.actions.legal.find((entry) => entry.action.kind === "endTurn");
      if (!next) break;
      flipped.add(active);
      await store.dispatch(next.example);
    } else break;
    if (walkthrough.complete && walkthrough.round !== store.state.game!.round) {
      phases.push(walkthrough);
      walkthrough = emptyWalkthrough(store.state.game!.round);
    }
    walkthrough = appendWalkthrough(
      walkthrough,
      store.state.lastEvents,
      store.state.game!,
      viewer,
      POOL_DEPS,
      store.state.lastStates,
    );
  }
  return [...phases, walkthrough];
}

describe("the cursor the table has moved to", () => {
  it("moves a fresh phase from its first beat, even when the first draw is well into it", () => {
    expect(motionStep(0, 12).step).toEqual({ from: 0, to: 12 });
    expect(motionStep(null, 12)).toEqual({ moved: 12, step: null });
  });

  it("does not play a beat again after the table is drawn one behind for a spotlight", () => {
    const behind = motionStep(5, 4);
    expect(behind.step).toBeNull();
    expect(motionStep(behind.moved, 5).step).toBeNull();
  });
});

describe("texts over one card", () => {
  const card = "villain" as InstanceId;
  const floats = (["+1 THREAT", "RESOLVED", "+3 THREAT", "STUNNED"] as const).map((text, index) => ({
    id: `${index}`,
    anchor: card,
    text,
    tone: text.endsWith("THREAT") ? ("threat" as const) : ("status" as const),
  }));

  it("adds numbers of one kind up in a still plan, and gives them longer", () => {
    const plan = planVillainMotion({ activation: null, floats, dealt: [], opening: false, still: true })!;
    expect(plan.acts.map((act) => (act.kind === "burst" ? act.text : act.kind))).toEqual(["+4 THREAT", "STUNNED"]);
    expect(plan.endAt).toBeGreaterThan(STILL_MS);
  });

  it("says no RESOLVED in a moving plan either", () => {
    const plan = planVillainMotion({ activation: null, floats, dealt: [], opening: false, still: false })!;
    const bursts = plan.acts.flatMap((act) => (act.kind === "burst" ? [act.text] : []));
    expect(bursts).toEqual(["+1 THREAT", "+3 THREAT", "STUNNED"]);
  });

  it("keeps the whole stack inside the table's window", () => {
    const window = { y: 50, height: 600 };
    for (const cardY of [60, 340, 640])
      for (let slot = 0; slot < 6; slot++) {
        const y = burstY(cardY, 40, 56, slot, window);
        expect(y).toBeGreaterThanOrEqual(90);
        expect(y).toBeLessThanOrEqual(610);
      }
    expect(burstY(60, 40, 56, 1, window)).toBeGreaterThan(burstY(60, 40, 56, 0, window));
  });
});

describe("a defender stepping up", () => {
  const beats = [
    {
      eventType: "defenderDeclared" as const,
      activation: {
        kind: "attack" as const,
        enemyInstanceId: "v" as never,
        defender: { instanceId: "h" as never },
        resolved: null,
      },
    },
  ];

  it("is said over it before the aim line, and a word said elsewhere is not floated again", () => {
    expect(defenseBetween(beats, 0, 1)).toEqual({ defender: "h", enemy: "v" });
    expect(defenseBetween(beats, 1, 1)).toBeNull();
    const plan = planVillainMotion({
      activation: null,
      floats: [
        { id: "1", anchor: "h" as never, text: "STUNNED", tone: "status" },
        { id: "2", anchor: "h" as never, text: "−2 HP", tone: "damage" },
      ],
      dealt: [],
      opening: false,
      still: false,
      defense: defenseBetween(beats, 0, 1),
    })!;
    const defend = plan.acts.find((act) => act.kind === "defend")!;
    expect(defend.hit).toBeLessThan(DEFEND_AIM_AT);
    const said = hushedPlan(plan, [{ target: "h" as never, text: "STUNNED" }]).acts.flatMap((act) =>
      act.kind === "burst" ? [act.text] : [],
    );
    expect(said).toEqual(["−2 HP"]);
    expect(tintedStatus(plan, 7).acts).toContainEqual(expect.objectContaining({ text: "STUNNED", tint: 7 }));
    expect(tintedStatus(plan, 7).acts).toContainEqual(expect.not.objectContaining({ tint: 7 }));
  });
});

describe("the lunge's aim line and the hit", () => {
  const lungeOf = (over: Partial<VillainMotionInput>) =>
    planVillainMotion(input(over))!.acts.find((act) => act.kind === "lunge")!;

  it("draws the aim first and strikes after it", () => {
    expect(lungeOf({})).toMatchObject({ aim: true, struck: true, hit: LUNGE_HIT_MS });
  });

  it("goes at once after a defender, whose step drew the line", () => {
    const defended = { enemy: id("rhino"), target: id("hero"), tone: "damage", defended: true } as const;
    expect(lungeOf({ activation: defended })).toMatchObject({ aim: false, hit: LUNGE_STRIKE_MS });
  });

  it("shakes nothing when no damage landed", () => {
    expect(lungeOf({ floats: [] })).toMatchObject({ struck: false });
  });
});

describe("what leaves the table in a step", () => {
  const game = (over: { playArea?: string[]; discard?: string[]; encounterDiscard?: string[] }): GameState =>
    ({
      instances: { cat: { cardId: "cat" }, goon: { cardId: "goon" }, charge: { cardId: "charge" } },
      cardPool: { cat: { type: "ally" }, goon: { type: "minion" }, charge: { type: "treachery" } },
      villainArea: [],
      victoryDisplay: [],
      players: [{ playerId: seat, playArea: over.playArea ?? [], discard: over.discard ?? [] }],
      encounterDecks: { main: { discard: over.encounterDiscard ?? [] } },
    }) as unknown as GameState;

  it("finds an ally and a minion gone to their piles, and a resolved treachery", () => {
    const before = game({ playArea: ["cat", "goon"] });
    const after = game({ discard: ["cat"], encounterDiscard: ["goon", "charge"] });
    expect(leftBetween(before, after, [id("charge")])).toEqual({
      defeated: [
        { card: "cat", playerId: seat },
        { card: "goon", playerId: null },
      ],
      discarded: ["charge"],
    });
    expect(leftBetween(after, after, [id("charge")])).toEqual({ defeated: [], discarded: [] });
  });

  const gone = { card: id("cat"), playerId: seat };
  const defeatOf = (plan: ReturnType<typeof planVillainMotion>) => plan!.acts.find((act) => act.kind === "defeat")!;

  it("lifts a defeated card after the blow of the same step, and nothing when still", () => {
    expect(defeatOf(planVillainMotion(input({ defeated: [gone] })))).toMatchObject({
      hit: LUNGE_HIT_MS + DEFEAT_AFTER_HIT_MS,
    });
    expect(planVillainMotion(input({ defeated: [gone], still: true }))!.acts.map((act) => act.kind)).toEqual(["burst"]);
  });

  it("counts from an earlier step's blow, its sound with it", () => {
    const plan = planVillainMotion(input({ activation: null, floats: [], defeated: [gone] }))!;
    const moved = liftAfterHits(plan, () => 500);
    expect(defeatOf(moved).hit).toBe(DEFEAT_AFTER_HIT_MS - 500);
    expect(moved.cues).toEqual([{ name: "card-discarded", at: DEFEAT_AFTER_HIT_MS - 500, lift: true }]);
    expect(defeatOf(liftAfterHits(plan, () => 9000)).hit).toBe(DEFEAT_LEAST_MS);
  });
});

describe("a boost card dealt facedown", () => {
  const game = (boostCards: string[]): GameState =>
    ({ instances: { rhino: { instanceId: "rhino", boostCards } } }) as unknown as GameState;

  it("flies to its enemy once, and nowhere when still", () => {
    const boosts = boostsBetween(game([]), game(["b1"]));
    expect(boosts).toEqual([{ card: "b1", enemy: "rhino" }]);
    expect(boostsBetween(game(["b1"]), game(["b1"]))).toEqual([]);
    const only = { activation: null, floats: [], boosts };
    expect(planVillainMotion(input(only))!.acts.map((act) => act.kind)).toEqual(["boost"]);
    expect(planVillainMotion(input({ ...only, still: true }))).toBeNull();
  });
});

describe("an attack prevented whole", () => {
  const resolved = { targetInstanceId: id("hero"), damageDealt: 4 };
  const beat = (over: { landing?: true; took?: number }, ...floats: Beat[]): VillainBeatLike => ({
    ...(over.took === undefined ? {} : { took: over.took }),
    floats,
    activation: {
      kind: "attack",
      enemyInstanceId: id("rhino"),
      attackedPlayerId: seat,
      ...(over.landing ? { landing: true as const } : {}),
      resolved,
    },
  });
  const prevented: Beat = { id: "0", anchor: id("hero"), text: "-", tone: "status", prevented: "other" };
  const tough: Beat = { ...prevented, prevented: "tough" };
  const strikes = (beats: readonly VillainBeatLike[]) =>
    beats.map((_, index) => resolvedBetween(beats, index, index + 1, table()));
  const words = (beats: readonly VillainBeatLike[]) =>
    strikes(beats).flatMap((activation, index) =>
      activation
        ? planVillainMotion(input({ activation, floats: beats[index]!.floats ?? [] }))!.acts.flatMap((act) =>
            act.kind === "burst" ? [act.text] : [],
          )
        : [],
    );

  it("says Dodged once, on the last prevention, when the hit closed with nothing dealt", () => {
    const beats = [
      beat({ landing: true, took: 0 }),
      beat({ landing: true }, prevented),
      beat({}, prevented, prevented),
    ];
    expect(strikes(beats).map(Boolean)).toEqual([false, false, true]);
    expect(words(beats)).toEqual(["Dodged!"]);
  });

  it("waits for the number on a partial prevention, a constant reduction included", () => {
    const open = [beat({ landing: true }), beat({ landing: true }, prevented)];
    expect(strikes(open).map(Boolean)).toEqual([false, false]);
    const landed = [beat({ landing: true, took: 3 }), beat({ landing: true }, prevented), beat({}, hurt)];
    expect(strikes(landed).map(Boolean)).toEqual([false, false, true]);
    expect(words(landed)).toEqual(["\u22123"]);
  });

  it("is not said when a tough status card stopped what was left", () => {
    const beats = [
      beat({ landing: true, took: 0 }),
      beat({ landing: true }, prevented),
      beat({ landing: true }, tough),
    ];
    expect(words(beats)).toEqual(["-"]);
    expect(strikes(beats)[2]?.dodged).toBeUndefined();
  });

  it("is not said of indirect or divided damage, which closes with no word on what was taken", () => {
    const beats = [beat({ landing: true }), beat({}, prevented)];
    expect(words(beats)).toEqual(["-"]);
  });
});

describe("a defense played as a card", () => {
  const attack = (labeled: boolean): VillainBeatLike[] => [
    {
      floats: [hurt],
      activation: {
        kind: "attack",
        enemyInstanceId: id("rhino"),
        attackedPlayerId: seat,
        defender: { instanceId: id("hero"), ...(labeled ? { labeled: true as const } : {}) },
        resolved: { targetInstanceId: id("hero"), damageDealt: 3 },
      },
    },
  ];
  const defended = (labeled: boolean) => resolvedBetween(attack(labeled), 0, 1, table())?.defended;

  it("still has the aim line, where a declared defender has drawn it already", () => {
    expect(defended(true)).toBeUndefined();
    expect(defended(false)).toBe(true);
  });
});

describe("how long the phase stays open for a blow", () => {
  it("waits for the hit and its number, past Fast's beat", () => {
    const plan = planVillainMotion(input({}))!;
    expect(readRemaining(plan, 320)).toBe(LUNGE_HIT_MS + NUMBER_POP_MS - 320);
    expect(readRemaining(plan, plan.endAt)).toBe(0);
  });

  it("waits for nothing under reduced motion", () => {
    expect(readRemaining(planVillainMotion(input({ still: true }))!, 0)).toBe(0);
  });
});

describe("where a step's cards go from", () => {
  const places = (drawn: readonly string[]) =>
    placesFor(
      planVillainMotion(input({ activation: null, floats: [], defeated: [{ card: id("ally"), playerId: seat }] }))!,
      (card) => (drawn.includes(card) ? "drawn" : undefined),
      () => "old",
      () => (drawn.includes("hero") ? "portrait" : undefined),
    );

  it("takes a defeated card from the last draw, else its owner's portrait, never from an older place", () => {
    expect(places(["ally", "hero"]).get(id("ally"))).toBe("drawn");
    expect(places(["hero"]).get(id("ally"))).toBe("portrait");
    expect(places([]).has(id("ally"))).toBe(false);
  });
});

describe("several cards going in one step", () => {
  const names = (over: Partial<VillainMotionInput>) =>
    planVillainMotion(input({ activation: null, floats: [], ...over }))!.cues.map((cue) => cue.name);
  const defeated = [
    { card: id("ally"), playerId: seat },
    { card: id("minion"), playerId: null },
  ];

  it("start each sound once", () => {
    expect(names({ defeated })).toEqual(["card-discarded"]);
    const boosts = [
      { card: id("b1"), enemy: id("rhino") },
      { card: id("b2"), enemy: id("rhino") },
    ];
    expect(names({ boosts })).toEqual(["encounter-dealt"]);
  });

  it("keeps each lift's sound with its own card when one is timed again", () => {
    const plan = planVillainMotion(input({ activation: null, floats: [], defeated }))!;
    const moved = liftAfterHits(plan, (card) => (card === "ally" ? 400 : null));
    const lifts = moved.acts.map((act) => act.hit).sort((a, b) => a - b);
    expect(moved.cues.map((cue) => cue.at + animationSoundCueMs(cue.name))).toEqual(lifts);
  });
});

describe("how a defeated card sets off", () => {
  const lay = { angle: 6, scale: 0.95, shade: 0.42 };

  it("starts as it lay, brightens as it lifts and lands upright", () => {
    expect(defeatPose(lay, 0, 0, 0.3)).toEqual(lay);
    expect(defeatPose(lay, 1, 0, 0.3)).toEqual({ angle: -5, scale: 1.06, shade: 0 });
    expect(defeatPose(lay, 1, 1, 0.3)).toMatchObject({ angle: 0, shade: 0 });
  });
});

describe("an attack prevented whole, with a choice opened before the hit closed", () => {
  /** Ms. Marvel plays Wiggle Room, and Morphogenetics is offered before the hit is over. */
  const events = (list: readonly object[]) => list as unknown as readonly GameEvent[];

  it("strikes and says Dodged on the first beat told after it closed", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 1,
    });
    const game = store.state.game!;
    const viewer = game.players[0]!.playerId;
    const hero = game.players[0]!.identity.instanceId;
    const enemy = game.villainArea[0]!;
    const open = appendWalkthrough(
      emptyWalkthrough(1),
      events([
        { type: "stepChanged", to: { phase: "villain", kind: "enemyActivations" } },
        { type: "enemyActivated", enemyInstanceId: enemy, playerId: viewer, activation: "attack" },
        {
          type: "attackResolved",
          enemyInstanceId: enemy,
          targetInstanceId: hero,
          baseAtk: 2,
          boostIcons: 0,
          defenseReduction: 0,
          damageDealt: 2,
        },
        { type: "framePushed", frameId: "f1", frame: "event" },
        {
          type: "triggerEvent",
          event: { kind: "dealDamage", fromAttack: true, sourceInstanceId: enemy, targetInstanceId: hero },
          phase: "initiated",
        },
        { type: "damagePrevented", targetInstanceId: hero, amount: 2, reason: "effect" },
      ]),
      game,
      viewer,
      POOL_DEPS,
    );
    const before = open.steps.flatMap((step) => step.beats);
    expect(resolvedBetween(before, 0, before.length, game)).toBeNull();

    const closed = appendWalkthrough(
      open,
      events([
        { type: "framePopped", frameId: "f1", frame: "event" },
        { type: "firstPlayerChanged", playerId: viewer },
      ]),
      game,
      viewer,
      POOL_DEPS,
    );
    const after = closed.steps.flatMap((step) => step.beats);
    expect(after.length).toBeGreaterThan(before.length);
    const activation = resolvedBetween(after, before.length, after.length, game)!;
    expect(activation).toMatchObject({ target: hero, dodged: true });
    const said = planVillainMotion(input({ activation, floats: [] }))!.acts.flatMap((act) =>
      act.kind === "burst" ? [act.text] : [],
    );
    expect(said).toEqual(["Dodged!"]);
  });
});
