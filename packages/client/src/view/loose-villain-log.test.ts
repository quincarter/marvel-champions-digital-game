import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { DAMAGE_INTERRUPT_CONFIG, startDamageInterruptGame } from "../store/dev-damage-interrupt-game.js";
import { SessionStore } from "../store/session-store.js";
import { phaseLogOf, stepResultsOf } from "./loose-villain-log.js";
import { revealOf, type RevealedStep } from "./villain-phase-reveal.js";
import {
  appendWalkthrough,
  emptyWalkthrough,
  VILLAIN_STEPS,
  type VillainStepKind,
  type Walkthrough,
  type WalkthroughBeat,
} from "./villain-walkthrough.js";

/** A real Rhino phase against Spider-Man in hero form: nobody defends and nothing is answered. */
async function wholePhase(): Promise<Walkthrough> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(DAMAGE_INTERRUPT_CONFIG);
  const viewer = store.state.game!.players[0]!.playerId;
  let walkthrough = emptyWalkthrough(1);
  let flipped = false;
  for (let i = 0; i < 60 && !walkthrough.complete; i++) {
    const actions = store.state.legal?.actions;
    if (actions?.kind === "choice") {
      const { choice } = actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    } else if (actions?.kind === "turn") {
      const kind = flipped ? "endTurn" : "changeForm";
      flipped = true;
      await store.dispatch(actions.legal.find((entry) => entry.action.kind === kind)!.example);
    } else break;
    walkthrough = appendWalkthrough(walkthrough, store.state.lastEvents, store.state.game!, viewer, POOL_DEPS);
  }
  return walkthrough;
}

/** For rows whose words need nothing from the table. */
const NO_GAME = {} as GameState;

describe("the log of a real villain phase", () => {
  let steps: readonly RevealedStep[];
  let all: readonly WalkthroughBeat[];

  beforeAll(async () => {
    const walkthrough = await wholePhase();
    const reveal = revealOf(walkthrough, 999);
    expect(reveal.caughtUp && walkthrough.complete).toBe(true);
    ({ steps } = reveal);
    all = steps.flatMap((step) => step.beats);
  }, 60_000);

  it("groups what happened by step, the newest step and the newest line first", () => {
    const log = phaseLogOf(steps, null);
    const numbers = log.map((group) => group.number);
    expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
    expect(numbers).toContain(1);
    const activations = log.find((group) => group.kind === "enemyActivations")!;
    expect(activations.lines.at(-1), "the first thing said is the last line").toMatch(/^You did not defend|^Boost: /);
    expect(activations.lines.some((line) => line.startsWith("Rhino hit Spider-Man"))).toBe(true);
  });

  it("says no pause, no attack begun once its hit is told, and no hit twice", () => {
    const lines = phaseLogOf(steps, null).flatMap((group) => group.lines);
    const pauses = all.filter((beat) => beat.pause !== null).map((beat) => beat.text);
    expect(pauses.length, "the phase did stop for the player").toBeGreaterThan(0);
    for (const pause of pauses) expect(lines).not.toContain(pause);
    expect(all.filter((beat) => beat.text === "Rhino attacks you.")).toHaveLength(2);
    // The villain's own activation is told by its hit; the attack Assault made it start is what the card did.
    const saying = phaseLogOf(steps, null).filter((group) => group.lines.includes("Rhino attacks you."));
    expect(saying.map((group) => group.kind)).toEqual(["revealEncounterCards"]);
    expect(all.some((beat) => /took \d+ damage from Rhino/.test(beat.text))).toBe(true);
    expect(lines.filter((line) => /took \d+ damage from Rhino/.test(line))).toEqual([]);
  });

  it("gives each finished step what it did", () => {
    const [threat, attack, dealt, revealed] = steps.map((each) => stepResultsOf(each, NO_GAME).join(" "));
    expect(threat).toMatch(/threat placed on/);
    expect(attack, "short enough for its row: the log has the sum").toMatch(/^Rhino hit Spider-Man for \d+\.?$/);
    expect(dealt).not.toBe("");
    expect(revealed).toMatch(/^You revealed /);
  });
});

const id = (value: string): InstanceId => value as InstanceId;
const beat = (text: string, over: Partial<WalkthroughBeat> = {}): WalkthroughBeat => ({
  id: text,
  text,
  pause: null,
  activation: null,
  ...over,
});
const step = (
  kind: VillainStepKind,
  beats: readonly WalkthroughBeat[],
  revealStatus: RevealedStep["revealStatus"],
): RevealedStep =>
  ({ kind, number: VILLAIN_STEPS.indexOf(kind) + 1, title: kind, beats, revealStatus }) as unknown as RevealedStep;

const attacking = (enemy: string, resolved = false): Pick<WalkthroughBeat, "activation"> =>
  ({
    activation: {
      kind: "attack",
      enemyInstanceId: id(enemy),
      ...(resolved ? { resolved: { targetInstanceId: id("hero"), damageDealt: 2 } } : { resolved: null }),
    },
  }) as unknown as Pick<WalkthroughBeat, "activation">;

describe("what the log keeps of a step", () => {
  it("keeps an attack that has begun and not yet landed, whoever attacked before it", () => {
    const beats = [
      beat("Shocker attacks you.", { eventType: "enemyActivated", ...attacking("shocker") }),
      beat("Shocker hit you for 2.", { eventType: "attackResolved", ...attacking("shocker", true) }),
      beat("Sandman attacks you.", { eventType: "enemyActivated", ...attacking("sandman") }),
    ];
    const [group] = phaseLogOf([step("enemyActivations", beats, "active")], null);
    expect(group!.lines).toEqual(["Sandman attacks you.", "Shocker hit you for 2."]);
  });

  it("keeps damage of its own that the same attack did after its hit", () => {
    const hurt = {
      eventType: "damageDealt",
      hurt: id("hero"),
      dealt: 2,
      ...attacking("shocker", true),
    } as const;
    const beats = [
      beat("Shocker hit you for 2.", { eventType: "attackResolved", ...attacking("shocker", true) }),
      beat("You took 2 damage.", hurt),
      beat("You took 1 damage.", { ...hurt, dealt: 1 }),
      beat("Vision took 1 damage.", { ...hurt, hurt: id("vision"), friendlyHurt: true }),
    ];
    const [group] = phaseLogOf([step("enemyActivations", beats, "active")], null);
    expect(group!.lines).toEqual(["Vision took 1 damage.", "You took 1 damage.", "Shocker hit you for 2."]);
  });

  it("keeps the damage line where what was taken is not what the hit said", () => {
    const hit = { eventType: "damageDealt", hurt: id("hero"), ...attacking("shocker", true) } as const;
    const beats = [
      beat("Shocker hit you for 2.", { eventType: "attackResolved", ...attacking("shocker", true) }),
      beat("You took 1 damage.", { ...hit, dealt: 1 }),
    ];
    const [group] = phaseLogOf([step("enemyActivations", beats, "active")], null);
    expect(group!.lines).toEqual(["You took 1 damage.", "Shocker hit you for 2."]);
  });

  it("counts two identical minions' hits and two cards dealt, never showing one", () => {
    const hit = (enemy: string) =>
      beat("Hydra hit you for 1.", { eventType: "attackResolved", ...attacking(enemy, true) });
    const dealt = () => beat("You are dealt a facedown encounter card.", { eventType: "cardMoved" });
    const log = phaseLogOf(
      [step("enemyActivations", [hit("a"), hit("b")], "done"), step("dealEncounterCards", [dealt(), dealt()], "done")],
      null,
    );
    expect(log.map((group) => group.lines)).toEqual([
      ["You are dealt a facedown encounter card. ×2"],
      ["Hydra hit you for 1. ×2"],
    ]);
  });

  it("keeps the draw that ended the player phase as the first thing that happened", () => {
    const steps = [step("placeThreat", [beat("1 threat placed.", { eventType: "threatPlaced" })], "done")];
    const log = phaseLogOf(steps, null, "You drew 2 cards.");
    expect(log.at(-1)).toEqual({ number: 0, kind: null, lines: ["You drew 2 cards."] });
  });

  it("leaves out the newest line where the words above say it, and never an older one like it", () => {
    const twice = [beat("You draw a card."), beat("You are dealt a card."), beat("You draw a card.")];
    const steps = [step("dealEncounterCards", twice, "active")];
    expect(phaseLogOf(steps, "You draw a card.")[0]!.lines).toEqual(["You are dealt a card.", "You draw a card."]);
    expect(phaseLogOf(steps, null)[0]!.lines).toHaveLength(3);
  });

  it("says each minion's own result on the step's row, and nothing before the step is over", () => {
    const beats = [
      beat("Rhino hit you for 2.", { eventType: "attackResolved", ...attacking("rhino", true) }),
      beat("Shocker hit you for 1.", { eventType: "attackResolved", ...attacking("shocker", true) }),
    ];
    const results = ["Rhino hit you for 2.", "Shocker hit you for 1."];
    expect(stepResultsOf(step("enemyActivations", beats, "done"), NO_GAME)).toEqual(results);
    expect(stepResultsOf(step("enemyActivations", beats, "active"), NO_GAME)).toEqual([]);
  });

  it("says no threat was placed where something else happened to it", () => {
    const beats = [beat("You took 1 damage instead.", { eventType: "damageDealt" })];
    const results = ["No threat placed.", "You took 1 damage instead."];
    expect(stepResultsOf(step("placeThreat", beats, "done"), NO_GAME)).toEqual(results);
  });
});

type Doctor = (events: readonly GameEvent[]) => readonly GameEvent[];

describe("a hit that was stopped, and an attack a card started", () => {
  /** Backflip's window answered (or not) in a real game, with the walkthrough fed every command. */
  async function afterBackflip(use: boolean, doctor: Doctor = (events) => events) {
    const store = new SessionStore(new LocalEngineHost());
    const finish = await startDamageInterruptGame(store);
    const viewer = store.state.game!.players[0]!.playerId;
    let walkthrough = emptyWalkthrough(1);
    const dispatch = store.dispatch.bind(store);
    store.dispatch = async (command) => {
      const ok = await dispatch(command);
      walkthrough = appendWalkthrough(
        walkthrough,
        doctor(store.state.lastEvents),
        store.state.game!,
        viewer,
        POOL_DEPS,
      );
      return ok;
    };
    await finish();
    const window = store.state.game!.pendingChoice!;
    await store.resolveChoice(use ? [window.options[0]!.optionId] : []);
    const game = store.state.game!;
    const attacks = revealOf(walkthrough, 999).steps[1]!;
    const done = { ...attacks, revealStatus: "done" as const };
    return { walkthrough, game, attacks: done, rows: stepResultsOf(done, game) };
  }

  it("says on the finished row that Backflip left nothing to take", async () => {
    const { rows } = await afterBackflip(true);
    expect(rows).toEqual(["Rhino attacked Spider-Man: no damage."]);
  }, 60_000);

  it("keeps the hit's own words where the damage landed whole", async () => {
    const { rows } = await afterBackflip(false);
    expect(rows).toEqual(["Rhino hit Spider-Man for 2."]);
  }, 60_000);

  it("says the hit, not no damage, where only damage after it was prevented", async () => {
    // A forced response's indirect damage, or Magic Shield against a later hit, once the attack's own has landed.
    const { rows } = await afterBackflip(false, (events) => {
      const hit = events.find((event) => event.type === "damageDealt");
      if (!hit) return events;
      const later = { type: "damagePrevented", targetInstanceId: hit.targetInstanceId, amount: 1, reason: "effect" };
      return [...events, later as GameEvent];
    });
    expect(rows).toEqual(["Rhino hit Spider-Man for 2."]);
  }, 60_000);

  it("keeps the hit's own words where the attack's damage is assigned in shares", async () => {
    // Indirect damage (Starshark): effects run over the attack's first event, and a share of them is prevented.
    let shared = false;
    const { rows } = await afterBackflip(false, (events) => {
      const at = events.findIndex((event) => event.type === "attackResolved");
      if (at < 0) return events;
      shared = true;
      const resolved = events[at] as Extract<GameEvent, { type: "attackResolved" }>;
      return [
        ...events.slice(0, at + 1),
        { type: "framePushed", frameId: "s1", frame: "event" },
        { type: "framePushed", frameId: "s2", frame: "effects" },
        { type: "damagePrevented", targetInstanceId: resolved.targetInstanceId, amount: 1, reason: "effect" },
        { type: "framePopped", frameId: "s2", frame: "effects" },
        { type: "framePopped", frameId: "s1", frame: "event" },
      ] as GameEvent[];
    });
    expect(shared).toBe(true);
    expect(rows).toEqual(["Rhino hit Spider-Man for 2."]);
  }, 60_000);

  it("names a minion that has left play as what it was treated as, never by its hidden card", () => {
    const drone = {
      ...attacking("gone", true).activation,
      enemyFacedownAs: { traits: ["Drone"] },
    } as unknown as WalkthroughBeat["activation"];
    const hit = beat("Drone hit you for 2.", { eventType: "attackResolved", activation: drone, took: 0 });
    const game = { instances: {} } as unknown as GameState;
    expect(stepResultsOf(step("enemyActivations", [hit], "done"), game)[0]).toMatch(/^Drone attacked /);
  });

  it("calls the attack Assault started an attack from its boost card on, never a scheme", async () => {
    const walkthrough = await wholePhase();
    const beats = walkthrough.steps[3]!.beats;
    const boosted = beats.filter((each) => each.eventType === "boostCardFlipped");
    expect(boosted.length).toBeGreaterThan(0);
    expect(boosted.map((each) => each.activation?.kind)).toEqual(boosted.map(() => "attack"));
  }, 60_000);
});
