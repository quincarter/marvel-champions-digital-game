import { describe, expect, it } from "vitest";
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import {
  LOOSE_MOTION_CAP_MS,
  pileLandsAt,
  planLooseMotion,
  stillPlan,
  type LooseMotionInput,
  type MotionAct,
  type MotionCard,
  type MotionRole,
  sideCardHeight,
  DEFEATED_BEAT_MS,
} from "./loose-motion.js";
import { CARD_ASPECT } from "./layout.js";
import { powerAfterMs, type PowerClip } from "./power-clips.js";

const p1 = "p1" as PlayerId;
const id = (value: string): InstanceId => value as InstanceId;

const ROLES: Record<string, MotionRole> = {
  hero: "hero",
  ally: "ally",
  ally2: "ally",
  ally3: "ally",
  kick: "event",
  res: "other",
  armor: "upgrade",
  minion: "enemy",
  villain: "enemy",
  scheme: "scheme",
  a: "enemy",
  b: "enemy",
  c: "enemy",
  d: "enemy",
  e: "enemy",
};

const card = (value: InstanceId): MotionCard => {
  const role = ROLES[value] ?? "other";
  return { role, playerId: role === "enemy" || role === "scheme" ? null : p1 };
};

const events = (...list: object[]): GameEvent[] => list as GameEvent[];
const damage = (source: string, target: string, extra: object = {}): object => ({
  type: "damageDealt",
  sourceInstanceId: source,
  targetInstanceId: target,
  amount: 2,
  ...extra,
});
const exhausted = (value: string): object => ({ type: "cardExhausted", instanceId: value });
const spent = (value: string): object => ({
  type: "cardDiscardedFromHand",
  playerId: p1,
  instanceId: value,
  why: { kind: "spent", paidFor: p1 },
});
const moved = (value: string, to: object = { kind: "encounterDiscard" }): object => ({
  type: "cardMoved",
  instanceId: value,
  from: { kind: "playArea" },
  to,
});
const played = (value: string): object => ({ type: "cardPlayed", playerId: p1, instanceId: value });

function plan(list: GameEvent[], extra: Partial<LooseMotionInput> = {}) {
  const targets = list.flatMap((event) =>
    event.type === "damageDealt"
      ? [event.targetInstanceId]
      : event.type === "threatRemoved"
        ? [event.schemeInstanceId]
        : [],
  );
  return planLooseMotion({
    events: list,
    card,
    beats: [...new Set(targets)].map((anchor) => ({ anchor, text: "−2" })),
    choicePending: false,
    ...extra,
  });
}

const actsOf = <K extends MotionAct["kind"]>(acts: readonly MotionAct[] | undefined, kind: K) =>
  (acts ?? []).filter((act): act is Extract<MotionAct, { kind: K }> => act.kind === kind);

describe("loose card motion", () => {
  it("lunges an attacker, holds the table until the hit and shows its own damage after", () => {
    const made = plan(
      events(exhausted("ally"), damage("ally", "minion"), damage("ally", "ally", { consequentialFrom: "attack" })),
    )!;
    expect(actsOf(made.acts, "lunge")).toMatchObject([{ card: "ally", target: "minion", hit: 820, end: 1500 }]);
    expect(made.releaseAt).toBe(820);
    expect(actsOf(made.acts, "burst").map((burst) => [burst.target, burst.start])).toEqual([
      ["minion", 820],
      ["ally", 1500],
    ]);
  });

  it("thwarts later, and the ally's own damage comes 760 after the hit", () => {
    const made = plan(
      events(
        { type: "threatRemoved", schemeInstanceId: "scheme", sourceInstanceId: "ally", amount: 1 },
        damage("ally", "ally", { consequentialFrom: "thwart" }),
      ),
    )!;
    expect(actsOf(made.acts, "burst").map((burst) => burst.start)).toEqual([1045, 1805]);
  });

  it("strikes at once after a drop on the target, and what it beat falls at 900", () => {
    const made = plan(
      events(
        damage("ally", "minion"),
        damage("ally", "ally", { consequentialFrom: "attack" }),
        { type: "characterDefeated", instanceId: "minion" },
        moved("minion"),
      ),
      { dropped: id("ally") },
    )!;
    expect(actsOf(made.acts, "lunge")).toMatchObject([{ card: "ally", dropped: true, hit: 331, end: 920 }]);
    expect(actsOf(made.acts, "burst").map((burst) => [burst.target, burst.start])).toEqual([
      ["minion", 331],
      ["ally", 1000],
    ]);
    expect(actsOf(made.acts, "defeat").map((act) => act.lift)).toEqual([900]);
  });

  it("still lunges when a tough status takes the damage, which names no source", () => {
    const made = plan(events(exhausted("ally"), { type: "damagePrevented", targetInstanceId: "villain", amount: 2 }))!;
    expect(actsOf(made.acts, "lunge")).toMatchObject([{ card: "ally", target: "villain" }]);
  });

  it("throws the event rather than the hero, after its resources leave at 0 and 110", () => {
    const made = plan(
      events(
        spent("res"),
        spent("res2"),
        played("kick"),
        damage("hero", "minion"),
        {
          type: "characterDefeated",
          instanceId: "minion",
        },
        moved("minion"),
      ),
    )!;
    expect(actsOf(made.acts, "lunge")).toEqual([]);
    expect(actsOf(made.acts, "spend").map((act) => act.start)).toEqual([0, 110]);
    expect(actsOf(made.acts, "throw")).toMatchObject([
      { card: "kick", target: "minion", start: 580, hit: 1960, end: 2290 },
    ]);
    expect(actsOf(made.acts, "defeat")).toMatchObject([{ card: "minion", lift: 2580, end: 3230 }]);
    expect([...made.leftHand].sort()).toEqual(["kick", "res", "res2"]);
    expect([...made.flown].sort()).toEqual(["kick", "minion", "res", "res2"]);
  });

  it("holds an event up for its target pick without holding the table, then strikes sooner", () => {
    const first = plan(events(spent("res"), played("kick")), { choicePending: true })!;
    expect(first.holding).toBe("kick");
    expect(first.releaseAt).toBe(0);
    const second = plan(
      events(damage("hero", "minion"), {
        type: "cardMoved",
        instanceId: "kick",
        from: { kind: "resolving" },
        to: { kind: "discard" },
      }),
      { held: first.holding },
    )!;
    expect(actsOf(second.acts, "throw")).toMatchObject([{ card: "kick", held: true, hit: 700 }]);
  });

  it("chains several actors and lets what runs past the cap land plainly", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "minion"),
        exhausted("ally2"),
        damage("ally2", "villain"),
        exhausted("ally3"),
        damage("ally3", "scheme"),
        exhausted("hero"),
        damage("hero", "scheme"),
      ),
    )!;
    const starts = actsOf(made.acts, "lunge").map((act) => act.start);
    expect(starts).toEqual([0, 970, 1940]);
    expect(made.endAt).toBeLessThanOrEqual(LOOSE_MOTION_CAP_MS);
  });

  it("leaves a target it cannot reach in time to its ordinary beat", () => {
    const list: object[] = [];
    const roles = ["ally", "ally2", "ally3", "hero"];
    const targets = ["minion", "villain", "minionB", "minionC"];
    roles.forEach((role, i) => list.push(exhausted(role), damage(role, targets[i]!)));
    ROLES.minionB = "enemy";
    ROLES.minionC = "enemy";
    const made = plan(events(...list))!;
    expect(made.burst.has(id("minionC"))).toBe(false);
  });

  it("flies a card discarded for a cost from the hand to its owner's pile", () => {
    const made = plan(
      events({
        type: "cardDiscardedFromHand",
        playerId: p1,
        instanceId: "res",
        why: { kind: "cost", sourceInstanceId: "ally" },
      }),
    )!;
    expect(actsOf(made.acts, "throw")).toMatchObject([{ card: "res", pile: p1, target: null, fly: 1110, end: 1500 }]);
    // Heard as it sets off and as it lands.
    expect(made.cues.map((cue) => [cue.name, cue.at])).toEqual([
      ["event-rise", 0],
      ["card-discarded", 1500],
    ]);
  });

  it("still shows the table from before until the hit when a decision opens after it", () => {
    const made = plan(events(exhausted("ally"), damage("ally", "minion")), { choicePending: true })!;
    expect(made.releaseAt).toBe(820);
  });

  it("flies a used upgrade to who it gave a status, with no burst, even after its target was picked", () => {
    const used = { type: "abilityResolved", instanceId: "armor" };
    const stun = { type: "statusGiven", instanceId: "minion", status: "stunned" };
    const atOnce = plan(events(used, stun))!;
    expect(actsOf(atOnce.acts, "throw")).toMatchObject([{ card: "armor", target: "minion" }]);
    expect(actsOf(atOnce.acts, "burst")).toEqual([]);
    const asked = plan(events(used), { choicePending: true })!;
    expect(asked.acts).toEqual([]);
    const later = plan(events(stun), { using: asked.using })!;
    expect(actsOf(later.acts, "throw")).toMatchObject([{ card: "armor", target: "minion" }]);
  });

  it("keeps a pile as it was until the card flying to it lands", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "minion"),
        { type: "characterDefeated", instanceId: "minion" },
        moved("minion"),
      ),
    )!;
    expect(pileLandsAt(made, null)).toBe(820 + 620 + 650);
    expect(pileLandsAt(made, p1)).toBe(0);
  });

  it("flies the upgrade that made its hero's attack, not the hero", () => {
    const made = plan(events({ ...damage("hero", "minion"), viaInstanceId: "armor" }))!;
    expect(actsOf(made.acts, "throw")).toMatchObject([{ card: "armor", target: "minion" }]);
    expect(actsOf(made.acts, "lunge")).toEqual([]);
  });

  it("makes a thrown event's pile wait until it lands, even when an earlier command played it", () => {
    const resolving = {
      type: "cardMoved",
      instanceId: "kick",
      from: { kind: "resolving" },
      to: { kind: "discard", playerId: p1 },
    };
    const made = plan(events(damage("hero", "minion"), resolving), { held: id("kick") })!;
    const [thrown] = actsOf(made.acts, "throw");
    expect(pileLandsAt(made, p1)).toBe(thrown!.hit + 630);
  });

  it("sends a defeated card with Victory to the victory display, leaving the discard piles alone", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "minion"),
        { type: "characterDefeated", instanceId: "minion" },
        { type: "cardMoved", instanceId: "minion", from: { kind: "playArea" }, to: { kind: "victoryDisplay" } },
      ),
    )!;
    expect(pileLandsAt(made, "victory")).toBe(820 + 620 + 650);
    expect(pileLandsAt(made, null)).toBe(0);
  });

  it("keeps an ally that dies of its own thwart on screen from the end of its lunge until it drops", () => {
    const made = plan(
      events(
        exhausted("ally"),
        { type: "threatRemoved", sourceInstanceId: "ally", schemeInstanceId: "scheme", amount: 1 },
        damage("ally", "ally", { consequentialFrom: "thwart" }),
        { type: "characterDefeated", instanceId: "ally" },
        moved("ally"),
      ),
    )!;
    const [lunge] = actsOf(made.acts, "lunge");
    expect(actsOf(made.acts, "defeat")[0]!.start).toBe(lunge!.end);
  });

  it("keeps a target the second attacker defeats on screen from the moment the table lets go of it", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "villain"),
        exhausted("ally2"),
        damage("ally2", "minion"),
        {
          type: "characterDefeated",
          instanceId: "minion",
        },
        moved("minion"),
      ),
    )!;
    expect(actsOf(made.acts, "defeat")[0]!.start).toBe(made.releaseAt);
  });

  it("drops a defeated Drone onto its player's discard pile, not the encounter's", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "minion"),
        { type: "characterDefeated", instanceId: "minion" },
        moved("minion", { kind: "discard", playerId: p1 }),
      ),
    )!;
    expect(actsOf(made.acts, "defeat")[0]!.playerId).toBe(p1);
    expect(pileLandsAt(made, p1)).toBeGreaterThan(0);
    expect(pileLandsAt(made, null)).toBe(0);
  });

  it("leaves a defeated card headed anywhere but a pile to its ordinary travel", () => {
    const made = plan(
      events(
        exhausted("ally"),
        damage("ally", "minion"),
        { type: "characterDefeated", instanceId: "minion" },
        moved("minion", { kind: "removedFromGame" }),
      ),
    )!;
    expect(actsOf(made.acts, "defeat")).toEqual([]);
    expect(made.flown.has(id("minion"))).toBe(false);
  });

  it("plays nothing for a villain phase or an enemy's blow", () => {
    expect(plan(events({ type: "stepChanged" }, exhausted("ally"), damage("ally", "minion")))).toBeNull();
    expect(plan(events(damage("villain", "hero")))).toBeNull();
  });

  describe("the power of whoever strikes", () => {
    const power = () => "thor" as const;
    const powers = (made: ReturnType<typeof plan>) => actsOf(made?.acts, "power");

    it("lasts as long as what it has to show after the blow", () => {
      const endOf = (clip: "thor" | "deadpool"): number => {
        const [act] = powers(plan(events(damage("hero", "villain")), { power: () => clip }));
        return act!.end - act!.hit;
      };
      expect(endOf("thor")).toBe(1100);
      expect(endOf("deadpool")).toBeGreaterThan(2000);
    });

    it("plays a longer one past the cap by as much as it is longer, so a paid-for event has it too", () => {
      const list = events(spent("res"), spent("res2"), spent("res3"), played("kick"), damage("hero", "villain"));
      const made = plan(list, { power: () => "deadpool" })!;
      const [act] = powers(made);
      expect(act).toMatchObject({ clip: "deadpool", target: "villain" });
      expect(made.endAt).toBe(act!.end);
      expect(made.endAt).toBeGreaterThan(LOOSE_MOTION_CAP_MS);
    });

    it("keeps a card it defeats on the table until it is done with it", () => {
      const list = events(
        damage("hero", "minion"),
        { type: "characterDefeated", instanceId: "minion" },
        moved("minion"),
      );
      const after = (clip: PowerClip): number => {
        const made = plan(list, { power: () => clip })!;
        return actsOf(made.acts, "defeat")[0]!.lift - powers(made)[0]!.hit;
      };
      expect(after("iron-man")).toBe(620);
      // Redwing still pecks at it 780 ms after the blow.
      expect(after("falcon")).toBeGreaterThan(900);
      // What he draws is read first.
      expect(after("deadpool")).toBe(powerAfterMs("deadpool"));
    });

    it("never draws on a card already gone, however late the blow", () => {
      const fallen = [{ type: "characterDefeated", instanceId: "minion" }, moved("minion")];
      const list = events(damage("ally", "a"), damage("ally2", "b"), damage("hero", "minion"), ...fallen);
      const made = plan(list, { power: (card) => (card === "hero" ? "deadpool" : null) })!;
      const [act] = powers(made);
      const [defeat] = actsOf(made.acts, "defeat");
      expect(act!.hit).toBeGreaterThan(2400);
      expect(defeat!.lift - act!.hit).toBe(powerAfterMs("deadpool"));
      expect(made.endAt).toBeGreaterThanOrEqual(defeat!.end);
      expect(made.flown.has(id("minion"))).toBe(true);
    });

    it("leaves out a drawing on one who is gone from their place at the blow, and no other power", () => {
      const beaten = events(damage("hero", "minion"), { type: "characterDefeated", instanceId: "minion" });
      const draws = { power: () => "deadpool" as const };
      const gone = plan(beaten, draws)!;
      expect(powers(gone)).toEqual([]);
      expect(actsOf(gone.acts, "lunge")).toHaveLength(1);
      // Any other still plays, and knows that what it leaves there cannot stay.
      for (const clip of ["thor", "falcon"] as const)
        expect(powers(plan(beaten, { power: () => clip }))).toMatchObject([{ clip, gone: ["minion"] }]);
      expect(powers(plan(beaten.slice(0, 1), { power }))).toMatchObject([{ gone: [] }]);
      const shuffled = {
        type: "cardMoved",
        instanceId: "minion",
        from: { kind: "play" },
        to: { kind: "encounterDeck" },
      };
      expect(powers(plan([...beaten, ...events(shuffled)], draws))).toEqual([]);
      // One whose When Defeated asks something is there until it is answered.
      const asking = plan(beaten, { ...draws, choicePending: true, inPlay: () => true });
      expect(powers(asking)).toHaveLength(1);
      // Malice stays in play, but on the ally she attaches to.
      const attached = events(moved("minion", { kind: "attachment", hostInstanceId: "ally" }));
      expect(powers(plan([...beaten, ...attached], { ...draws, inPlay: () => true }))).toEqual([]);
      // Another villain takes the place of one who stays in play.
      const campaign = [{ kind: "activated" as const, card: id("villain"), old: id("minion") }];
      expect(powers(plan(beaten.slice(0, 1), { ...draws, campaign }))).toEqual([]);
      // The last villain stays where he is as the game ends, and one who only loses a stage is still there.
      expect(powers(plan([...beaten, ...events({ type: "gameEnded" })], draws))).toHaveLength(1);
      const stage = { type: "villainStageAdvanced", instanceId: "minion" };
      expect(powers(plan([...beaten.slice(0, 1), ...events(stage)], draws))).toHaveLength(1);
    });

    it("plays for the damage of a card that first removes threat", () => {
      const list = events(
        played("kick"),
        { type: "threatRemoved", sourceInstanceId: "hero", schemeInstanceId: "scheme", amount: 1 },
        damage("hero", "villain"),
      );
      expect(powers(plan(list.slice(0, 2), { power }))).toEqual([]);
      expect(powers(plan(list, { power })).map((act) => act.target)).toEqual(["villain"]);
    });

    it("leaves out one that the longest motion would cut short", () => {
      const list = events(damage("hero", "minion"), damage("ally", "a"), damage("ally2", "b"), damage("ally3", "c"));
      const made = plan(list, { power, dropped: id("hero") });
      expect(actsOf(made?.acts, "lunge").map((act) => act.card)).toEqual(["hero", "ally", "ally2", "ally3"]);
      expect(powers(made).map((act) => act.card)).toEqual(["hero", "ally", "ally2"]);
    });

    it("lands with the lunge, without moving the hit", () => {
      const list = events(exhausted("hero"), damage("hero", "villain"));
      const [lunge] = actsOf(plan(list)!.acts, "lunge");
      expect(powers(plan(list, { power }))).toMatchObject([
        { card: "hero", target: "villain", clip: "thor", hit: lunge!.hit },
      ]);
      expect(plan(list, { power })!.releaseAt).toBe(plan(list)!.releaseAt);
    });

    it("plays once for a blow on several, and leaves its marks on no more than four of them", () => {
      const list = events(played("kick"), ...["a", "b", "c", "d", "e"].map((to) => damage("hero", to)));
      const made = plan(list, { power });
      expect(powers(made)).toMatchObject([{ target: "a", also: ["b", "c", "d"] }]);
      expect(actsOf(made!.acts, "burst")).toHaveLength(5);
    });

    it("lands on enemies only, not on a friend the same card hurts", () => {
      const made = plan(events(played("kick"), damage("hero", "ally"), damage("hero", "villain")), { power });
      expect(powers(made).map((act) => act.target)).toEqual(["villain"]);
    });

    it("is not shown under reduced motion", () => {
      expect(powers(stillPlan(plan(events(played("kick"), damage("hero", "minion")), { power })!))).toEqual([]);
    });
  });

  it("under reduced motion only fades what changed, holding nothing back", () => {
    const made = stillPlan(plan(events(spent("res"), played("kick"), damage("hero", "minion")))!)!;
    expect(made.acts.map((act) => act.kind)).toEqual(["burst"]);
    expect(made.releaseAt).toBe(0);
    expect(made.leftHand.size).toBe(0);
    expect(made.flown.size).toBe(0);
  });
});

describe("a hero's own card leaving its place", () => {
  it("fits across a side as tall as the table, and is as tall as a strip or a tile", () => {
    const wide = { x: 0, y: 44, width: 257, height: 856 };
    expect(sideCardHeight(wide) * CARD_ASPECT).toBeLessThan(wide.width);
    expect(sideCardHeight({ x: 0, y: 44, width: 430, height: 229 })).toBe(229);
    // A place shaped like the card itself keeps the card's own size, or a turning card would shrink as it sets off.
    expect(sideCardHeight({ x: 0, y: 0, width: 220 * CARD_ASPECT, height: 220 })).toBe(220);
  });
});

describe("another villain becoming active as one is defeated", () => {
  const campaign = [{ kind: "activated" as const, card: id("villain"), old: id("minion") }];
  const defeated = { type: "characterDefeated", instanceId: "minion" };
  const said = (list: GameEvent[], beats: { anchor: InstanceId; text: string }[]) => {
    const planned = plan(list, { campaign, beats })!;
    const stamp = actsOf(planned.acts, "stamp")[0]!;
    const cue = planned.cues.find((each) => each.name === "word-stamp")!;
    return { planned, stamp, cue };
  };

  it('says "My turn!" once the burst that says "Defeated" is over, its sound with it', () => {
    const beats = [{ anchor: id("minion"), text: "DEFEATED" }];
    const { planned, stamp, cue } = said(events(damage("hero", "minion"), defeated, moved("minion")), beats);
    const burst = actsOf(planned.acts, "burst")[0]!;
    expect(stamp.start).toBe(burst.end);
    expect(cue.at).toBeGreaterThan(burst.end - 500);
    expect(planned.endAt).toBeGreaterThanOrEqual(stamp.end);
  });

  it("waits for the floating word where no burst says it, and not at all where nothing falls", () => {
    const fallen = said(events(defeated), []);
    expect(fallen.stamp.start).toBe(DEFEATED_BEAT_MS);
    const none = said(events(), []);
    expect(none.stamp.start).toBe(300);
  });
});
