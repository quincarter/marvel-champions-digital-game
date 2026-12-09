import type { BasicPowerRef, IllegalAction, LegalAction, LegalActions } from "@mc/engine";
import { pendingBasicPowers, readyEntries, settledActions, withFilledTargets } from "./pending-targets.js";

const attack = (instanceId: string, targets: readonly string[], pending: boolean): LegalAction =>
  ({
    action: { kind: "basicAttack", instanceId },
    example: { type: "basicAttack", playerId: "p1", attackerInstanceId: instanceId, targetInstanceId: targets[0] },
    targets,
    blockedTargets: [],
    needsPayment: false,
    ...(pending ? { targetsPending: true } : {}),
  }) as unknown as LegalAction;

const recover = { action: { kind: "basicRecover" }, targets: [], blockedTargets: [] } as unknown as LegalAction;

const list = (legal: readonly LegalAction[]): LegalActions => ({ kind: "turn", legal, illegal: [] });

test("lists only the pending basic powers of a turn", () => {
  const actions = list([attack("hero", ["v"], true), attack("ally", ["v"], false), recover]);
  expect(pendingBasicPowers(actions)).toEqual([{ kind: "basicAttack", instanceId: "hero" }]);
  expect(pendingBasicPowers({ kind: "gameOver" })).toEqual([]);
});

test("fills each pending entry with its whole one and leaves the rest", () => {
  const actions = list([attack("hero", ["v"], true), recover, attack("ally", ["v"], true)]);
  const asked = pendingBasicPowers(actions);
  const whole = [attack("hero", ["v", "m1"], false), attack("ally", ["v", "m2"], false)];
  const filled = withFilledTargets(actions, asked, whole);
  expect(filled).toEqual(list([whole[0]!, recover, whole[1]!]));
  expect(pendingBasicPowers(filled!)).toEqual([]);
});

test("an answer that is not a legal entry for the action asked for gives null", () => {
  const actions = list([attack("hero", ["v"], true)]);
  const asked = [{ kind: "basicAttack", instanceId: "hero" }] as unknown as readonly BasicPowerRef[];
  const illegal = { action: asked[0], reason: "no_valid_target", message: "", blockedTargets: [] } as IllegalAction;
  expect(withFilledTargets(actions, asked, [null])).toBeNull();
  expect(withFilledTargets(actions, asked, [illegal])).toBeNull();
  expect(withFilledTargets(actions, asked, [attack("ally", ["v"], false)])).toBeNull();
  expect(withFilledTargets(actions, asked, [])).toBeNull();
});

const thwart = (instanceId: string): LegalAction =>
  ({ action: { kind: "basicThwart", instanceId }, targets: ["s"], blockedTargets: [] }) as unknown as LegalAction;

test("readyEntries holds every character's power of a kind while any of them is pending", () => {
  const hero = attack("hero", ["v"], true);
  const ally = attack("ally", ["m"], false);
  expect(readyEntries([hero, ally, recover, thwart("hero")])).toEqual([recover, thwart("hero")]);
  expect(readyEntries([ally, recover])).toEqual([ally, recover]);
});

test("settledActions leaves out every entry of a pending kind, legal and illegal, and nothing else", () => {
  const blockedAttack = {
    action: { kind: "basicAttack", instanceId: "ally2" },
    reason: "no_valid_target",
    message: "guard",
    blockedTargets: [{ instanceId: "v", reason: "no_valid_target", message: "guard" }],
  } as unknown as IllegalAction;
  const actions: LegalActions = {
    kind: "turn",
    legal: [attack("hero", ["v"], true), attack("ally", ["m"], false), thwart("hero"), recover],
    illegal: [blockedAttack],
  };
  expect(settledActions(actions)).toEqual({ kind: "turn", legal: [thwart("hero"), recover], illegal: [] });
  const settled: LegalActions = { kind: "turn", legal: [attack("ally", ["m"], false)], illegal: [blockedAttack] };
  expect(settledActions(settled)).toBe(settled);
  expect(settledActions({ kind: "gameOver" })).toEqual({ kind: "gameOver" });
});
