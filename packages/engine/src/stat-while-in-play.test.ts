/**
 * A lasting grant that lasts while its card stays in play (`LastingGrantUntil "whileInPlay"`, `LastingDuration
 * whileInPlay`): "If no minions were put into play this way, Subterranean Packbeast gets +1 ATK and +1 SCH" (community
 * pack `ff-mole-man-dh`; issue #1213).
 *
 * Sources: RRG 1.8 "Leaves Play" (p. 27): "When a card leaves play, there is no memory of its previous state and it is
 * considered to be a new copy of the card", so the bonus ends as the card leaves play and does not come back with it.
 * "Lasting Effects" (p. 26): an effect lasts "for the duration specified by the effect", and no clock is named here.
 * "Flip" (p. 20) and "Form, Change Form" (p. 21): a flipped card stays in play and keeps its lasting effects. "'Swap'"
 * (p. 42): an in-play card swapped with a card of another title leaves play. "Villain Defeat" (p. 47): a new villain
 * stage is the same character only when it has the same title.
 */

import { flat, trait, type AnyCard, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { createCtx } from "./ctx.js";
import { endWhileInPlayOnNewTitle, leavePlayAtOnce } from "./effects.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { hasKeyword } from "./keywords.js";
import { characterProfile, currentName, discardZoneFor, mustVillain } from "./query.js";
import { swapCards } from "./resolve/swap-cards.js";
import { cardsInPlay, traitsOf } from "./select.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubMinion, stubVillain } from "./testing/fixtures.js";
import { giveCard, TREACHERY } from "./testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  playerCardIntoPlay,
} from "./testing/wave3.js";

const ELITE = trait("Elite");
const one = { kind: "const", value: 1 } as const;
const def = (definition: AbilityDefinition) => definition;
const eventOf = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, def({ trigger: { kind: "action" }, effects }));
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), id: ability.ref };
};
const named = (printedId: string): TargetRef => ({ kind: "each", query: { printedId: printedId as CardId } });
const whileInPlayGrants = (target: TargetRef): readonly EffectSpec[] => [
  { kind: "modifyStatUntil", stat: "atk", amount: one, target, until: "whileInPlay" },
  { kind: "modifyStatUntil", stat: "sch", amount: one, target, until: "whileInPlay" },
  { kind: "grantKeywordUntil", keyword: { name: "guard" }, target, until: "whileInPlay" },
  { kind: "grantTraitUntil", trait: ELITE, target, until: "whileInPlay" },
];

/** "Gets +1 ATK and +1 SCH" as its own When Revealed (Subterranean Packbeast's real case). */
const PACK_REVEALED = stubAbility(
  "pack.revealed",
  def({
    trigger: { kind: "whenRevealed" },
    effects: [
      { kind: "modifyStatUntil", stat: "atk", amount: one, target: { kind: "self" }, until: "whileInPlay" },
      { kind: "modifyStatUntil", stat: "sch", amount: one, target: { kind: "self" }, until: "whileInPlay" },
    ],
  }),
);
const PACK = stubMinion({ id: "pack", atk: 1, sch: 1, hp: 30, abilities: [PACK_REVEALED.ref] });
const BEAST = stubMinion({ id: "beast", atk: 1, sch: 1, hp: 20 });
const OTHER = stubMinion({ id: "other", atk: 1, sch: 1, hp: 20 });
const HELPER = stubAlly({ id: "helper", cost: 0, atk: 1, thw: 1, hp: 3 });
/** Two minion faces of one card (a flip that keeps the card type). */
const faces = <A extends AnyCard, B extends AnyCard>(a: A, b: B): readonly [A, B] => [
  { ...a, otherFaceId: b.id as CardId },
  { ...b, otherFaceId: a.id as CardId },
];
const [TWIN, TWIN_B] = faces(
  stubMinion({ id: "twin", atk: 1, sch: 1, hp: 20 }),
  stubMinion({ id: "twin-b", atk: 1, sch: 1, hp: 20 }),
);
/** A minion whose other face is an ally (Black Swan's shape, `mts` 21180–21189, the other way round). */
const [TURNCOAT, TURNCOAT_ALLY] = faces(
  stubMinion({ id: "turncoat", atk: 1, sch: 1, hp: 20 }),
  stubAlly({ id: "turncoat-ally", cost: 0, atk: 1, thw: 1, hp: 5 }),
);
const TWO_STAGE = stubVillain({
  id: "two-stage",
  stages: [
    { hp: flat(8), atk: 1, sch: 1 },
    { hp: flat(10), atk: 2, sch: 1 },
  ],
});

const beast = named(BEAST.id);
const BUFF = eventOf("buff", whileInPlayGrants(beast));
const BUFF_HELPER = eventOf("buff-helper", whileInPlayGrants(named(HELPER.id)));
const BUFF_TWIN = eventOf("buff-twin", whileInPlayGrants(named(TWIN.id)));
const BUFF_TURNCOAT = eventOf("buff-turncoat", whileInPlayGrants(named(TURNCOAT.id)));
const BUFF_VILLAIN = eventOf("buff-villain", whileInPlayGrants({ kind: "villain" }));
const BUFF_EVERY_MINION = eventOf("buff-every-minion", [
  { kind: "modifyStatUntil", stat: "atk", amount: one, affects: { categories: ["minion"] }, until: "whileInPlay" },
]);
/** Discards the beast, then gives that (now out-of-play) card the grant. */
const BUFF_GONE = eventOf("buff-gone", [
  { kind: "moveCards", cards: { kind: "ref", ref: beast }, to: "discard", bind: "gone" },
  { kind: "modifyStatUntil", stat: "atk", amount: one, target: { kind: "slot", slot: "gone" }, until: "whileInPlay" },
]);
const BANISH = eventOf("banish", [{ kind: "moveCards", cards: { kind: "ref", ref: beast }, to: "discard" }]);
const REMOVE = eventOf("remove", [{ kind: "moveCards", cards: { kind: "ref", ref: beast }, to: "removedFromGame" }]);
const KILL = eventOf("kill", [{ kind: "dealDamage", target: beast, amount: { kind: "const", value: 99 } }]);
const RECALL = eventOf("recall", [{ kind: "moveCards", cards: { kind: "ref", ref: named(HELPER.id) }, to: "hand" }]);
/** Discards the beast and puts that same card back into play at once, within one resolution. */
const BOUNCE = eventOf("bounce", [
  { kind: "moveCards", cards: { kind: "ref", ref: beast }, to: "discard", bind: "gone" },
  { kind: "putIntoPlay", card: { kind: "slot", slot: "gone" }, controller: { kind: "controller" } },
]);
const FLIP_TWIN = eventOf("flip-twin", [{ kind: "flipCard", target: named(TWIN.id) }]);
const FLIP_TURNCOAT = eventOf("flip-turncoat", [{ kind: "flipCard", target: named(TURNCOAT.id) }]);
/** "Reveal the top card of the encounter deck." */
const REVEAL = eventOf("reveal", [{ kind: "revealEncounterCard", player: { kind: "controller" } }]);
const HIT_VILLAIN = eventOf("hit-villain", [
  { kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "const", value: 8 } },
]);

const EVENTS = [
  BUFF,
  BUFF_HELPER,
  BUFF_TWIN,
  BUFF_TURNCOAT,
  BUFF_VILLAIN,
  BUFF_EVERY_MINION,
  BUFF_GONE,
  BANISH,
  REMOVE,
  KILL,
  RECALL,
  BOUNCE,
  FLIP_TWIN,
  FLIP_TURNCOAT,
  HIT_VILLAIN,
  REVEAL,
];
const deps = depsOf(PACK_REVEALED, ...EVENTS.map((e) => e.ability));

function game(villain = false): GameState {
  return gameAtFirstTurn({
    cards: [PACK, BEAST, OTHER, HELPER, TWIN, TWIN_B, TURNCOAT, TURNCOAT_ALLY, TWO_STAGE, ...EVENTS.map((e) => e.card)],
    deps,
    deck: [HELPER.id, ...EVENTS.flatMap((e) => [e.card.id, e.card.id])],
    encounter: [PACK.id, BEAST.id, OTHER.id, TWIN.id, TURNCOAT.id, ...copiesOf(TREACHERY.id, 10)],
    ...(villain ? { villain: TWO_STAGE } : {}),
  });
}
function start() {
  return minionEngagedWith(game(), BEAST.id);
}

function run(state: GameState, commands: readonly Command[]) {
  const driven = driveSession(startSession(state), deps, commands);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return driven.session.state;
}
function play(state: GameState, card: CardId) {
  const given = giveCard(state, P1, card);
  return run(given.state, [
    { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
  ]);
}
const endRound = (state: GameState) => run(state, [{ type: "endTurn", playerId: P1 }]);
const statsOf = (state: GameState, id: InstanceId) => {
  const profile = characterProfile(state, id, deps);
  return { atk: profile?.atk, sch: profile?.sch };
};
const whileInPlayEffects = (state: GameState) =>
  state.lastingEffects.filter((effect) => effect.duration.kind === "whileInPlay");
const granted = (state: GameState, id: InstanceId) => ({
  guard: hasKeyword(state, id, "guard", deps),
  elite: traitsOf(state, id, deps).includes(ELITE),
});

describe("a grant while the card stays in play", () => {
  it("lasts across phase and round ends, and survives a replay and a save", () => {
    const { state, id } = start();
    const buffed = play(state, BUFF.card.id);
    expect(statsOf(buffed, id)).toEqual({ atk: 2, sch: 2 });
    expect(granted(buffed, id)).toEqual({ guard: true, elite: true });
    expect(whileInPlayEffects(buffed)).toHaveLength(4);
    const later = endRound(endRound(buffed));
    expect(cardsInPlay(later)).toContain(id);
    expect(statsOf(later, id)).toEqual({ atk: 2, sch: 2 });
    expect(granted(later, id)).toEqual({ guard: true, elite: true });
    expect(JSON.parse(JSON.stringify(later.lastingEffects))).toEqual(later.lastingEffects);
  });

  it("is made by a minion's own When Revealed on itself, engaged by then (RRG 1.8 p. 41)", () => {
    const revealed = play(onTopOfEncounterDeck(game(), PACK.id), REVEAL.card.id);
    const pack = cardsInPlay(revealed).find((id) => revealed.instances[id]?.cardId === PACK.id);
    expect(pack).toBeDefined();
    expect(revealed.instances[pack!]?.engagedWith).toBe(P1);
    expect(whileInPlayEffects(revealed)).toHaveLength(2);
    expect(statsOf(revealed, pack!)).toEqual({ atk: 2, sch: 2 });
  });

  it("is not made with only an `affects` query, or on a target out of play", () => {
    const { state } = start();
    expect(whileInPlayEffects(play(state, BUFF_EVERY_MINION.card.id))).toEqual([]);
    expect(whileInPlayEffects(play(state, BUFF_GONE.card.id))).toEqual([]);
  });
});

describe("it ends as the card leaves play", () => {
  it("ends at the leave-play moment itself, before any state check (`leaveNow`)", () => {
    const { state, id } = start();
    const buffed = play(state, BUFF.card.id);
    const ctx = createCtx(buffed, deps);
    leavePlayAtOnce(ctx, id, discardZoneFor(buffed, id));
    expect(cardsInPlay(ctx.state)).not.toContain(id);
    expect(whileInPlayEffects(ctx.state)).toEqual([]);
    expect(ctx.events.filter((e) => e.type === "lastingEffectEnded")).toHaveLength(4);
  });

  it("ends when the card is discarded, defeated by damage or removed from the game", () => {
    const { state, id } = start();
    const buffed = play(state, BUFF.card.id);
    for (const how of [BANISH, KILL, REMOVE]) {
      const gone = play(buffed, how.card.id);
      expect(cardsInPlay(gone), how.card.id).not.toContain(id);
      expect(whileInPlayEffects(gone), how.card.id).toEqual([]);
    }
  });

  it("ends when an ally returns to its owner's hand, and is not back when it is played again", () => {
    const { state, id } = playerCardIntoPlay(game(), HELPER.id);
    const buffed = play(state, BUFF_HELPER.card.id);
    expect(characterProfile(buffed, id, deps)?.atk).toBe(2);
    const recalled = play(buffed, RECALL.card.id);
    expect(whileInPlayEffects(recalled)).toEqual([]);
    const again = run(recalled, [
      { type: "playCard", playerId: P1, cardInstanceId: id, payment: [], attachToInstanceId: null },
    ]);
    expect(cardsInPlay(again)).toContain(id);
    expect(characterProfile(again, id, deps)?.atk).toBe(1);
  });

  it("does not come back when the same card re-enters play within one resolution", () => {
    const { state, id } = start();
    const bounced = play(play(state, BUFF.card.id), BOUNCE.card.id);
    expect(cardsInPlay(bounced)).toContain(id);
    expect(whileInPlayEffects(bounced)).toEqual([]);
    expect(statsOf(bounced, id)).toEqual({ atk: 1, sch: 1 });
    expect(granted(bounced, id)).toEqual({ guard: false, elite: false });
  });

  it("ends when the card is swapped with a card of another title (RRG 1.8 \"'Swap'\", p. 42)", () => {
    const { state, id } = start();
    const buffed = play(state, BUFF.card.id);
    const other = Object.values(buffed.instances).find((i) => i.cardId === OTHER.id)!.instanceId;
    const ctx = createCtx(buffed, deps);
    swapCards(ctx, id, other);
    expect(cardsInPlay(ctx.state)).not.toContain(id);
    expect(cardsInPlay(ctx.state)).toContain(other);
    expect(whileInPlayEffects(ctx.state)).toEqual([]);
  });
});

describe("a flip is not leaving play", () => {
  it("a flip to a face of the same card type keeps it", () => {
    const { state, id } = minionEngagedWith(game(), TWIN.id);
    const flipped = play(play(state, BUFF_TWIN.card.id), FLIP_TWIN.card.id);
    expect(flipped.instances[id]?.cardId).toBe(TWIN_B.id);
    expect(cardsInPlay(flipped)).toContain(id);
    expect(whileInPlayEffects(flipped)).toHaveLength(4);
    expect(statsOf(flipped, id)).toEqual({ atk: 2, sch: 2 });
  });

  it("a flip to another card type (a minion turning ally) keeps it while the card stays in play", () => {
    const { state, id } = minionEngagedWith(game(), TURNCOAT.id);
    const flipped = play(play(state, BUFF_TURNCOAT.card.id), FLIP_TURNCOAT.card.id);
    expect(flipped.instances[id]?.cardId).toBe(TURNCOAT_ALLY.id);
    expect(cardsInPlay(flipped)).toContain(id);
    expect(whileInPlayEffects(flipped)).toHaveLength(4);
    expect(characterProfile(flipped, id, deps)?.atk).toBe(2);
  });
});

describe('a villain\'s next stage (RRG 1.8 "Villain Defeat", p. 47)', () => {
  it("a stage of the same title keeps it", () => {
    const buffed = play(game(true), BUFF_VILLAIN.card.id);
    const villainId = buffed.activeVillainId;
    expect(whileInPlayEffects(buffed)).toHaveLength(4);
    const advanced = play(buffed, HIT_VILLAIN.card.id);
    expect(mustVillain(advanced, villainId).stageIndex).toBe(1);
    expect(whileInPlayEffects(advanced)).toHaveLength(4);
    expect(statsOf(advanced, villainId).atk).toBe(3);
  });

  it("a stage of another title ends it (`endWhileInPlayOnNewTitle`)", () => {
    const buffed = play(game(true), BUFF_VILLAIN.card.id);
    const villainId = buffed.activeVillainId;
    const same = createCtx(buffed, deps);
    endWhileInPlayOnNewTitle(same, villainId, currentName(buffed, villainId));
    expect(whileInPlayEffects(same.state)).toHaveLength(4);
    const retitled = createCtx(buffed, deps);
    endWhileInPlayOnNewTitle(retitled, villainId, "Someone Else");
    expect(whileInPlayEffects(retitled.state)).toEqual([]);
  });

  it("a stage of another title drops only the villain from a grant that also names another card", () => {
    const buffed = play(game(true), BUFF_VILLAIN.card.id);
    const villainId = buffed.activeVillainId;
    const other = buffed.players[0]!.identity.instanceId;
    const shared = {
      ...buffed,
      lastingEffects: buffed.lastingEffects.map((effect) =>
        "targets" in effect && effect.targets !== null && effect.duration.kind === "whileInPlay"
          ? { ...effect, targets: [...effect.targets, other] }
          : effect,
      ),
    };
    const retitled = createCtx(shared, deps);
    endWhileInPlayOnNewTitle(retitled, villainId, "Someone Else");
    const left = whileInPlayEffects(retitled.state);
    expect(left).toHaveLength(4);
    for (const effect of left) expect("targets" in effect ? effect.targets : null).toEqual([other]);
  });
});
