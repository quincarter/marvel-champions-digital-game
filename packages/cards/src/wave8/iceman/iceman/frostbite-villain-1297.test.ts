import { cardId, WAVE8_CARDS } from "@mc/content";
import { createGame, undefeatedVillains, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { mergeRegistries } from "../../../dsl/index.js";
import { P1, firstLegal, identityOf, inst, instancesOf, playerOf, settle } from "../../../testing/harness.js";
import { driveEventsPicking, withForm } from "../../../testing/staging.js";
import { WAVE5_CARDS } from "../../../wave5/index.js";
import { WAVE5_DEPS } from "../../../wave5/testing.js";
import { wave5Scenario } from "../../../wave5/setup.js";
import { wave8StarterDeckSetup } from "../../setup.js";
import { ICEMAN_IDENTITY } from "./identity.js";
import { ICEMAN_SUPPORT_UPGRADES_ALLIES } from "./support-upgrades-allies.js";

vi.setConfig({ testTimeout: 120_000 });

/**
 * Issue #1297: Frostbite (`iceman` 46002) on a villain that is defeated while others remain (the Sinister Six). A
 * defeated villain stage that is not the last one flips and stays; the last stage removes the villain from play, and
 * Frostbite, a permanent upgrade that stays in play unattached (`staysWhenHostLeaves`), must still hear "attached enemy
 * leaves play" and go back to set aside. It used to stay in its owner's play area, so Freeze! found nothing to attach.
 */
const DEPS: EngineDeps = {
  abilities: mergeRegistries(WAVE5_DEPS.abilities, ICEMAN_IDENTITY, ICEMAN_SUPPORT_UPGRADES_ALLIES),
};
const FROSTBITE = "46002";

function game(): GameState {
  const base = wave5Scenario("sinister-six", { seed: 1, players: [{ starterDeckId: "ghost-spider" }] });
  const iceman = wave8StarterDeckSetup("iceman-aggression");
  const created = createGame({ ...base, players: [iceman], cardPool: [...WAVE5_CARDS, ...WAVE8_CARDS] } as never, DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const settled = settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS);
  return withForm(settled, { heroForm: 0 });
}

describe("Frostbite on a villain that leaves play (#1297)", () => {
  it("is set aside again when its villain is defeated and removed, so Freeze! has a copy next time", () => {
    const start = game();
    const villain: InstanceId = start.activeVillainId!;
    const staged = {
      ...start,
      instances: { ...start.instances, [villain]: { ...inst(start, villain), damage: 1_000 } },
    } as GameState;
    // Attach one copy by hand through Freeze!: damage is already lethal, so check the copy ends set aside, not in play.
    const { state, events } = driveEventsPicking(
      DEPS,
      staged,
      (s) => {
        const choice = s.pendingChoice!;
        if (choice.prompt.kind === "chooseTriggers") {
          const freeze = choice.options.find((o) => o.optionId.endsWith("46001a.freeze"));
          return freeze ? [freeze.optionId] : firstLegal(s);
        }
        return firstLegal(s);
      },
      { type: "basicAttack", playerId: P1, attackerInstanceId: identityOf(staged), targetInstanceId: villain },
    );
    // Freeze! did attach a copy to the villain before the attack's damage defeated it.
    const attached = events.filter(
      (e) => e.type === "cardMoved" && e.cardId === cardId(FROSTBITE) && e.to.kind === "attachment",
    );
    expect(attached).toHaveLength(1);
    expect(undefeatedVillains(state)).not.toContain(villain);
    const copies = instancesOf(state, FROSTBITE);
    expect(copies).toHaveLength(6);
    const supply = playerOf(state, P1).setAside.filter((id) => state.instances[id]!.cardId === cardId(FROSTBITE));
    expect(supply).toHaveLength(6);
    expect(playerOf(state, P1).playArea.filter((id) => copies.includes(id))).toEqual([]);
  });
});
