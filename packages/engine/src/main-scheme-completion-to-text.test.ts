/**
 * #1192: schemes that card text advances between, none of whose completion loses (DesignHacker's Doctor Doom: "Advance
 * to the set-aside scheme Latverian Industriousness A"; Mystic Portals / Protection Spell complete the scheme; Leyline
 * Network: "After a main scheme is completed ..."). The schemes are named stages of one card, each marked
 * `completionToCardText`: completing one marks it complete, announces `mainSchemeCompleted` and leaves the next stage
 * to text (`advanceMainScheme` with `to`), as at a group of alternatives, but without needing a second stage to follow.
 */
import { flat, type CardId, type MainSchemeCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { playerId } from "./ids.js";
import { createGame } from "./setup.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(30), atk: 0, sch: 0 }] });

const eventCard = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const PLOT = eventCard("plot", [
  { kind: "placeThreat", target: { kind: "mainScheme" }, amount: { kind: "const", value: 3 } },
]);
const COMPLETE = eventCard("complete", [{ kind: "completeMainScheme", scheme: { kind: "mainScheme" } }]);
const TO_C = eventCard("to-c", [{ kind: "advanceMainScheme", to: { stageNumber: 1, name: "Scheme C" } }]);
const EVENTS = [PLOT, COMPLETE, TO_C];
const deps: EngineDeps = depsOf(...EVENTS.map((e) => e.ability));

const stage = { startingThreat: flat(0), targetThreat: flat(3), acceleration: flat(0) };
/** Three schemes as named stages, all stage 1; `flagged` says whether completing one leaves the next to text. */
const schemeOf = (flagged: boolean): MainSchemeCard => {
  const base = stubMainScheme({ id: "portals", stages: [stage, stage, stage] });
  const [first, ...rest] = base.stages.map((s, index) => ({
    ...s,
    stageNumber: 1,
    name: `Scheme ${"ABC"[index]}`,
    ...(flagged ? { completionToCardText: true } : {}),
  }));
  return { ...base, stages: [first!, ...rest] };
};

function game(flagged: boolean) {
  const identities = seatIdentities(HERO, 1);
  const scheme = schemeOf(flagged);
  const result = createGame(
    {
      seed: 5,
      cards: [QUIET_VILLAIN, scheme, BLANK, ...EVENTS.map((e) => e.card), ...identities],
      villainCardId: QUIET_VILLAIN.id,
      mainSchemeCardId: scheme.id,
      encounterDeck: Array.from({ length: 16 }, () => BLANK.id as CardId),
      includeIdentitySets: false,
      players: identities.map((identity) => ({
        identityCardId: identity.id,
        deck: EVENTS.flatMap((e) => [e.card.id, e.card.id, e.card.id]),
      })),
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return runCommands(result.state, deps);
}

function play(state: GameState, card: { readonly card: { readonly id: CardId } }) {
  const given = giveCard(state, p1, card.card.id);
  return runCommands(given.state, deps, {
    type: "playCard",
    playerId: p1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  });
}

describe("#1192 a completion that leaves the next scheme to card text", () => {
  it("threat reaching the target completes the stage without losing or advancing, and announces it", () => {
    const { state, events } = play(game(true).state, PLOT);
    expect(state.outcome).toBeNull();
    expect(state.mainScheme.stageIndex).toBe(0);
    expect(state.mainScheme.completed).toBe(true);
    expect(events.filter((e) => e.type === "mainSchemeCompleted")).toEqual([
      { type: "mainSchemeCompleted", stageIndex: 0 },
    ]);
    // What "After a main scheme is completed" (Leyline Network) listens for.
    expect(
      events.some((e) => e.type === "triggerEvent" && e.event.kind === "mainSchemeCompleted" && e.phase === "resolved"),
    ).toBe(true);
  });

  it("a card that completes the scheme (Protection Spell) does the same, on the final stage too", () => {
    const first = play(game(true).state, COMPLETE);
    expect(first.state.outcome).toBeNull();
    expect(first.state.mainScheme.completed).toBe(true);
    const last = play(play(game(true).state, TO_C).state, COMPLETE);
    expect(last.state.mainScheme.stageIndex).toBe(2);
    expect(last.state.outcome).toBeNull();
    expect(last.state.mainScheme.completed).toBe(true);
  });

  it("card text then advances to the named scheme: that stage is in play, not completed", () => {
    const completed = play(game(true).state, PLOT).state;
    const { state, events } = play(completed, TO_C);
    expect(state.mainScheme.stageIndex).toBe(2);
    expect(state.mainScheme.completed).toBe(false);
    expect(events.some((e) => e.type === "mainSchemeAdvanced" && e.stageIndex === 2)).toBe(true);
  });

  it("without the flag the final stage still loses, as printed (the base rule is unchanged)", () => {
    const { state } = play(play(game(false).state, TO_C).state, COMPLETE);
    expect(state.outcome?.result).toBe("loss");
  });
});
