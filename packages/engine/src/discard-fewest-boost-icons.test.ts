/**
 * `EffectSpec discardFacedownBoostCards.pick: "fewestBoostIcons"` (#1216; Stolen Proto Spectrolyzer, `ff-annihilus-dh`):
 * "Forced Interrupt: When the villain activates, give it 1 additional boost card. Then, look at each of the villain's
 * facedown boost cards and discard the card with the fewest boost icons." The discard is unturned (no log line
 * names a face or its icons). A tie is broken by the ability's controller, or the first player for an encounter card
 * (RRG 1.8 "First Player", p. 19), who sees the tied cards face up ("Look, Looked-At", p. 27). Synthetic cards: the
 * villain is given 2 facedown boost cards outside its activation, then the forced interrupt to its activation gives it
 * one more and discards by icons.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import { replay, startSession } from "./engine.js";
import { mustInstance } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  onTopOfEncounterDeck,
  P1,
  P2,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";

const ZERO = stubTreachery({ id: "zero-icons", boostIcons: 0 });
const ZERO_B = stubTreachery({ id: "zero-icons-b", boostIcons: 0 });
const ONE = stubTreachery({ id: "one-icon", boostIcons: 1 });
const ONE_B = stubTreachery({ id: "one-icon-b", boostIcons: 1 });
const TWO = stubTreachery({ id: "two-icons", boostIcons: 2 });
const THREE = stubTreachery({ id: "three-icons", boostIcons: 3 });
const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(30), atk: 0, sch: 1 }] });

/** "Give the villain 2 facedown boost cards." */
const GIFT = stubAbility("gift.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "giveBoostCard", enemy: { kind: "villain" }, count: { kind: "const", value: 2 } }],
});
const GIFT_CARD = stubEvent({ id: "gift", cost: 0, abilities: [GIFT.ref] });

/** The Spectrolyzer's text, as the DSL builds it. */
const spectrolyzer = (id: string, count?: number) =>
  stubAbility(id, {
    trigger: { kind: "interrupt", forced: true, on: { on: "enemyActivating", sourceIs: { categories: ["villain"] } } },
    effects: [
      { kind: "giveBoostCard", enemy: { kind: "eventSource" } },
      {
        kind: "discardFacedownBoostCards",
        from: { kind: "eventSource" },
        pick: "fewestBoostIcons",
        ...(count ? { count: { kind: "const", value: count } } : {}),
      },
    ],
  });
const SPECTROLYZER = spectrolyzer("spectrolyzer.forced-interrupt");
/** The same, discarding the 2 cards with the fewest icons (a tie can then sit above a card that goes for sure). */
const SPECTROLYZER_2 = spectrolyzer("spectrolyzer-2.forced-interrupt", 2);

/**
 * The villain holds the cards of `held` (the first dealt first) when it activates; the card dealt by the Spectrolyzer is
 * `third`, and the activation's own boost card is `own`. `pick` answers a tie prompt.
 */
function activation(
  held: readonly [typeof ONE, typeof ONE],
  third: typeof ONE,
  own: typeof ONE,
  pick: (options: readonly string[]) => readonly string[] = (options) => [options[0]!],
  ability = SPECTROLYZER,
) {
  const deps = depsOf(GIFT, ability);
  const base = gameAtFirstTurn({
    cards: [ZERO, ZERO_B, ONE, ONE_B, TWO, THREE, GIFT_CARD],
    deps,
    villain: VILLAIN,
    mainScheme: stubMainScheme({
      id: "scheme",
      stages: [
        {
          startingThreat: flat(0),
          targetThreat: flat(99),
          acceleration: flat(0),
          abilities: [ability.ref],
        },
      ],
    }),
    encounter: [
      ...copiesOf(ZERO.id, 4),
      ...copiesOf(ONE.id, 4),
      ...copiesOf(ONE_B.id, 4),
      ...copiesOf(ZERO_B.id, 4),
      ...copiesOf(TWO.id, 4),
      ...copiesOf(THREE.id, 4),
      ...copiesOf(ZERO.id, 20),
    ],
    deck: copiesOf(GIFT_CARD.id, 2),
  });
  // Stack the deck: the two held cards, then (after the gift is played) the Spectrolyzer's and the activation's own.
  const stackedHeld = onTopOfEncounterDeck(onTopOfEncounterDeck(base, held[1].id), held[0].id);
  const gifted = playFree(stackedHeld, deps, GIFT_CARD.id).state;
  const heldIds = mustInstance(gifted, gifted.activeVillainId!).boostCards;
  const stacked = onTopOfEncounterDeck(onTopOfEncounterDeck(gifted, own.id), third.id);
  const step = stacked.step;
  if (step.kind !== "turn") throw new Error(step.kind);
  const looks: (readonly string[])[] = [];
  const prompts: { options: readonly { optionId: string; label: string; ref: unknown }[] }[] = [];
  const { session, events } = driveSession(
    startSession(stacked),
    deps,
    [{ type: "endTurn", playerId: step.activePlayerId }],
    (s) => {
      const choice = s.pendingChoice!;
      if (choice.prompt.kind === "lookAt") {
        looks.push(choice.options.map((o) => o.label));
        return defaultPick(s);
      }
      if (choice.prompt.kind !== "chooseOption") return defaultPick(s);
      prompts.push({ options: choice.options as never });
      return pick(choice.options.map((o) => o.optionId));
    },
  );
  const state: GameState = session.state;
  const dealt = events.flatMap((e) => (e.type === "boostCardDealt" ? [e.instanceId] : []));
  return {
    deps,
    session,
    prompts,
    looks,
    heldIds,
    third: dealt[0]!,
    discarded: events.flatMap((e) => (e.type === "boostCancelled" && e.scope === "discarded" ? [e.instanceId] : [])),
    flipped: events.flatMap((e) => (e.type === "boostCardFlipped" ? [e.instanceId] : [])),
    threat: mustInstance(state, state.mainScheme.instanceId).threat,
    prompt: prompts[0],
  };
}

const replays = (r: {
  readonly session: ReturnType<typeof startSession>;
  readonly deps: ReturnType<typeof depsOf>;
}) => {
  const replayed = replay(r.session.log, r.deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(r.session.state);
};

describe("discardFacedownBoostCards pick fewestBoostIcons: the Spectrolyzer", () => {
  it("1 and 2 icons held, a third with 3: the 1-icon card is discarded unseen and the attack resolves with the others", () => {
    const r = activation([ONE, TWO], THREE, ZERO);
    expect(r.discarded).toEqual([r.heldIds[0]]);
    expect(r.flipped).not.toContain(r.heldIds[0]);
    expect(r.flipped).toContain(r.heldIds[1]);
    expect(r.flipped).toContain(r.third);
    // SCH 1 + 2 + 3 + the activation's own 0-icon card.
    expect(r.threat).toBe(6);
    expect(r.prompts).toEqual([]);
    // No tie, yet the resolving player looked at every facedown boost card: face up, in the order dealt.
    expect(r.looks).toEqual([["one-icon", "two-icons", "three-icons"]]);
    replays(r);
  });

  it("the card it gives can be the one discarded: held 1 and 2 icons, a third with none", () => {
    const r = activation([ONE, TWO], ZERO, ZERO_B);
    expect(r.discarded).toEqual([r.third]);
    expect(r.flipped).toEqual(expect.arrayContaining([...r.heldIds]));
    expect(r.flipped).not.toContain(r.third);
    expect(r.threat).toBe(1 + 1 + 2);
    replays(r);
  });

  it("a tie asks the first player, showing the tied cards (only those) face up", () => {
    const r = activation([ONE, ONE_B], TWO, ZERO);
    expect(r.prompts).toHaveLength(1);
    // The tied cards are shown face up, in the order dealt; the untied third card is not offered.
    expect(r.prompt!.options.map((o) => o.optionId)).toEqual([...r.heldIds]);
    expect(r.prompt!.options.map((o) => o.label)).toEqual(["one-icon", "one-icon-b"]);
    // The look covers every facedown card, the untied third included; the selection offers only the tied ones.
    expect(r.looks).toEqual([["one-icon", "one-icon-b", "two-icons"]]);
    // The first dealt is the first option: discarded, the second held card stays and flips.
    expect(r.discarded).toEqual([r.heldIds[0]]);
    expect(r.threat).toBe(1 + 1 + 2 + 0);
    replays(r);
  });

  it("a count-2 discard over icons 0, 1, 1: the 0-icon card goes for sure and the first player picks one of the tied pair", () => {
    // Held ONE then ZERO, given ONE_B: the cut falls in the tie of ONE and ONE_B, with ZERO below it.
    const r = activation([ONE, ZERO], ONE_B, ZERO_B, (options) => [options[1]!], SPECTROLYZER_2);
    expect(r.prompts).toHaveLength(1);
    expect(r.prompt!.options.map((o) => o.optionId)).toEqual([r.heldIds[0], r.third]);
    expect(new Set(r.discarded)).toEqual(new Set([r.heldIds[1], r.third]));
    expect(r.flipped).toContain(r.heldIds[0]);
    expect(r.threat).toBe(1 + 1 + 0);
    replays(r);
  });

  it("a tie answered with the second option discards the second dealt", () => {
    const r = activation([ONE, ONE_B], TWO, ZERO, (options) => [options[1]!]);
    // (the second option is the second held card)
    expect(r.discarded).toEqual([r.heldIds[1]]);
    expect(r.flipped).toContain(r.heldIds[0]);
    expect(r.flipped).not.toContain(r.heldIds[1]);
    replays(r);
  });
});

/** "Forced Interrupt: When the villain activates, discard its facedown boost card with the fewest icons": a player card. */
const SHREDDER = stubAbility("shredder.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "enemyActivating", sourceIs: { categories: ["villain"] } } },
  effects: [{ kind: "discardFacedownBoostCards", from: { kind: "villain" }, pick: "fewestBoostIcons" }],
});
const SHREDDER_CARD = stubSupport({ id: "shredder", cost: 0, abilities: [SHREDDER.ref] });

describe("a tie on a player card is the controller's to break", () => {
  it("player 2's card asks player 2 while player 1 is the first player", () => {
    const deps2 = depsOf(GIFT, SHREDDER);
    const base = gameAtFirstTurn({
      cards: [ZERO, ONE, ONE_B, GIFT_CARD, SHREDDER_CARD],
      deps: deps2,
      villain: VILLAIN,
      players: 2,
      encounter: [...copiesOf(ONE.id, 4), ...copiesOf(ONE_B.id, 4), ...copiesOf(ZERO.id, 30)],
      deck: [...copiesOf(GIFT_CARD.id, 2), SHREDDER_CARD.id],
    });
    const held = onTopOfEncounterDeck(onTopOfEncounterDeck(base, ONE_B.id), ONE.id);
    const gifted = playFree(held, deps2, GIFT_CARD.id).state;
    const ready = playerCardIntoPlay(gifted, SHREDDER_CARD.id, P2).state;
    expect(ready.firstPlayerId).toBe(P1);
    const choosers: string[] = [];
    driveSession(
      startSession(ready),
      deps2,
      [
        { type: "endTurn", playerId: P1 },
        { type: "endTurn", playerId: P2 },
      ],
      (s) => {
        const choice = s.pendingChoice!;
        if (choice.prompt.kind === "chooseOption" && choice.options.some((o) => o.label === "one-icon")) {
          choosers.push(choice.playerId);
        }
        return defaultPick(s);
      },
    );
    expect(choosers).toEqual([P2]);
  });
});
