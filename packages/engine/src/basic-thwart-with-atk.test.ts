/**
 * #1200: `modifyBasicPower.useStat: "atk"`, the mirror of Befuddle's `useStat: "thw"` (docs/phase7-wave6.md §3.32,
 * §4.1 Q22). A synthetic side scheme shaped like Insectoid Ambush (community pack Annihilus, 06b: "Hero Interrupt: When
 * a hero uses a basic power to thwart this scheme, they may use their ATK instead of their THW.").
 *
 * The thwart removes the hero's ATK with its ATK modifiers, and THW modifiers do not apply. It is still a basic thwart
 * of that scheme for every other purpose ("after you thwart" responses fire).
 */

import { flat, type AnyCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubIdentity, stubSideScheme, stubSupport, stubVillain } from "./testing/fixtures.js";
import { defaultPick, HERO, runWith } from "./testing/scenario.js";
import { encounterCardInVillainArea, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const yourIdentity = { categories: ["identity"], controller: "you" } as const;

/** ATK 3, THW 2. */
const BRAWLER = stubIdentity({
  id: HERO.id,
  hp: 10,
  atk: 3,
  thw: 2,
  def: 2,
  rec: 3,
  heroHandSize: 5,
  alterEgoHandSize: 6,
});
/** "Your identity gets +1 ATK and +3 THW": an ATK modifier and a THW modifier. */
const BOOSTS = stubAbility(
  "boosts.constant",
  def({
    trigger: {
      kind: "constant",
      modifiers: [
        { stat: "atk", amount: 1, target: yourIdentity },
        { stat: "thw", amount: 3, target: yourIdentity },
      ],
    },
    effects: [],
  }),
);
const TRAINING = stubSupport({ id: "training", cost: 0, abilities: [BOOSTS.ref] });
const AMBUSH_INTERRUPT = stubAbility(
  "ambush.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: false,
      form: "hero",
      on: { on: "thwart", attackKind: "basic", targetIs: { self: true }, sourceIs: { categories: ["hero"] } },
    },
    effects: [{ kind: "modifyBasicPower", useStat: "atk" }],
  }),
);
const AMBUSH = stubSideScheme({ id: "ambush", startingThreat: 9, abilities: [AMBUSH_INTERRUPT.ref] });
const PLAIN = stubSideScheme({ id: "plain", startingThreat: 9 });
/** "After you thwart, place a counter here": shows the thwart still is one. */
const TALLY_RESPONSE = stubAbility(
  "tally.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "thwart", sourceIs: yourIdentity } },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "tally", amount: { kind: "const", value: 1 } },
    ],
  }),
);
const TALLY = stubSupport({ id: "tally", cost: 0, abilities: [TALLY_RESPONSE.ref] });
const deps: EngineDeps = depsOf(BOOSTS, AMBUSH_INTERRUPT, TALLY_RESPONSE);

interface Setup {
  readonly state: GameState;
  readonly hero: InstanceId;
  readonly ambush: InstanceId;
  readonly plain: InstanceId;
  readonly tally: InstanceId;
}

function setup(): Setup {
  const villain = stubVillain({ id: "villain", stages: [{ hp: flat(90), atk: 1, sch: 1 }] });
  const cards: readonly AnyCard[] = [BRAWLER, TRAINING, TALLY, AMBUSH, PLAIN];
  let state = gameAtFirstTurn({
    cards,
    deps,
    villain,
    deck: [TRAINING.id, TALLY.id],
    encounter: [AMBUSH.id, PLAIN.id],
  });
  if (mustPlayer(state, P1).identity.form !== "hero")
    state = runWith(deps, state, { type: "changeForm", playerId: P1 });
  const ambush = encounterCardInVillainArea(state, AMBUSH.id, 9);
  const plain = encounterCardInVillainArea(ambush.state, PLAIN.id, 9);
  const training = playerCardIntoPlay(plain.state, TRAINING.id);
  const tally = playerCardIntoPlay(training.state, TALLY.id);
  return {
    state: tally.state,
    hero: mustPlayer(tally.state, P1).identity.instanceId,
    ambush: ambush.id,
    plain: plain.id,
    tally: tally.id,
  };
}

const thwart = (thwarter: InstanceId, scheme: InstanceId): Command => ({
  type: "basicThwart",
  playerId: P1,
  thwarterInstanceId: thwarter,
  schemeInstanceId: scheme,
});
/** Takes the optional interrupt when it is offered, else the default. */
const takeAmbush = (state: GameState): readonly string[] => {
  const offered = state.pendingChoice?.options.find((option) => option.optionId.includes(AMBUSH_INTERRUPT.ref.id));
  return offered ? [offered.optionId] : defaultPick(state);
};
const threat = (state: GameState, id: InstanceId) => mustInstance(state, id).threat;

describe('#1200 `modifyBasicPower.useStat: "atk"`: a basic thwart made with ATK', () => {
  it("taken, the thwart removes ATK with ATK modifiers (3 + 1), no THW modifier; still a thwart", () => {
    const s = setup();
    const { session } = driveSession(startSession(s.state), deps, [thwart(s.hero, s.ambush)], takeAmbush);
    expect(threat(session.state, s.ambush)).toBe(5);
    expect(mustInstance(session.state, s.tally).counters["tally"]).toBe(1);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("declined, the thwart removes THW with THW modifiers (2 + 3)", () => {
    const s = setup();
    const { session } = driveSession(startSession(s.state), deps, [thwart(s.hero, s.ambush)], defaultPick);
    expect(threat(session.state, s.ambush)).toBe(4);
    expect(mustInstance(session.state, s.tally).counters["tally"]).toBe(1);
  });

  it("is not offered for a thwart of another scheme", () => {
    const s = setup();
    const { session } = driveSession(startSession(s.state), deps, [thwart(s.hero, s.plain)], takeAmbush);
    expect(threat(session.state, s.plain)).toBe(4);
    expect(threat(session.state, s.ambush)).toBe(9);
  });
});
