import { describe, expect, it } from "vitest";
import type { GameState, IllegalAction, InstanceId, LegalAction, LegalActions } from "@mc/engine";
import { aimCurve, aimedAt, aimLabelPlace, dragAxisOf, dragStartOf, hasBasicPower } from "./drag-aim.js";
import { HOLD_SLOP_PX, HoldGesture, type AimAxis } from "./hold-gesture.js";
import type { TargetingPanel } from "./targeting-panel.js";

const id = (value: string): InstanceId => value as InstanceId;
const state = {
  instances: { suit: { attachedTo: "rhino" }, rhino: { attachedTo: null } },
  players: [],
} as unknown as GameState;
const deps = {} as never;

const legal = (kind: string, who: string, extra: object = {}): LegalAction =>
  ({ action: { kind, instanceId: who }, targets: [], blockedTargets: [], ...extra }) as unknown as LegalAction;
const illegal = (kind: string, who: string, reason: string, blocked: readonly string[] = []): IllegalAction =>
  ({
    action: { kind, instanceId: who },
    reason,
    message: reason,
    blockedTargets: blocked.map((instanceId) => ({ instanceId, reason, message: `barred ${instanceId}` })),
  }) as unknown as IllegalAction;
const turn = (yes: readonly LegalAction[], no: readonly IllegalAction[] = []): LegalActions => ({
  kind: "turn",
  legal: yes,
  illegal: no,
});
const panel = (options: readonly string[], refusals: readonly string[] = []): TargetingPanel =>
  ({
    options: options.map((instanceId) => ({ instanceId, name: instanceId, lines: ["3 to 1"] })),
    refusals: refusals.map((instanceId) => ({ instanceId, name: instanceId, label: "Guard" })),
  }) as unknown as TargetingPanel;

describe("what a drag starts", () => {
  const both = ["attack", "thwart"] as const;
  const start = (
    actions: LegalActions,
    panels: Record<string, TargetingPanel> = {},
    powers: readonly ("attack" | "thwart")[] = both,
  ) => dragStartOf(state, deps, actions, id("hero"), powers, (entry) => panels[entry.action.kind]!);

  it("lets the target decide the power, and says why a barred one is barred", () => {
    const made = start(turn([legal("basicAttack", "hero"), legal("basicThwart", "hero")]), {
      basicAttack: panel(["minion"], ["rhino"]),
      basicThwart: panel(["scheme"]),
    });
    if (made?.kind !== "aim") throw new Error("no arrow");
    const said = [...made.aim.targets].map(([target, words]) => [target, words.power, words.allowed, words.lines[0]]);
    expect(said).toEqual([
      ["minion", "attack", true, "3 to 1"],
      ["rhino", "attack", false, "Guard"],
      ["scheme", "thwart", true, "3 to 1"],
    ]);
  });

  it("still gives the reasons for a power with no legal target at all", () => {
    const made = start(turn([], [illegal("basicThwart", "hero", "no_valid_target", ["scheme"])]));
    expect(made).toMatchObject({ kind: "aim" });
    expect(made?.kind === "aim" && made.aim.targets.get(id("scheme"))?.lines).toEqual(["barred scheme"]);
  });

  it("says a character is exhausted, and has nothing for an alter-ego, a stranger or another's turn", () => {
    expect(start(turn([], [illegal("basicAttack", "hero", "already_exhausted", ["rhino"])]))).toEqual({
      kind: "exhausted",
      id: id("hero"),
    });
    expect(start(turn([], [illegal("basicAttack", "hero", "wrong_form", ["rhino"])]))).toBeNull();
    expect(start(turn([legal("basicAttack", "ally")]))).toBeNull();
    expect(start({ kind: "notYourTurn", activePlayerId: null, legal: [], illegal: [] })).toBeNull();
  });

  it("offers only the powers allowed now, and waits for targets still being worked out", () => {
    const actions = turn([legal("basicAttack", "hero", { targetsPending: true }), legal("basicThwart", "hero")]);
    const panels = { basicThwart: panel(["scheme"]) };
    expect(start(actions, panels, ["attack"])).toMatchObject({ kind: "aim", aim: { targets: new Map() } });
    expect(start(turn([legal("basicThwart", "hero")]), panels, ["attack"])).toBeNull();
  });

  it("knows whose basic powers are listed", () => {
    expect(hasBasicPower(turn([], [illegal("basicAttack", "hero", "already_exhausted")]), id("hero"))).toBe(true);
    expect(hasBasicPower(turn([legal("basicRecover", "hero")]), id("hero"))).toBe(false);
  });
});

describe("the card under the arrow", () => {
  it("counts an attachment as the card it is on, unless it is a target itself", () => {
    const words = { power: "attack", allowed: true, title: "", lines: [] } as const;
    const aim = (targets: readonly string[]) => ({
      source: id("hero"),
      targets: new Map(targets.map((target) => [id(target), words])),
    });
    expect(aimedAt(state, aim(["rhino"]), id("suit"))).toBe("rhino");
    expect(aimedAt(state, aim(["rhino", "suit"]), id("suit"))).toBe("suit");
    expect(aimedAt(state, aim(["minion"]), id("suit"))).toBeNull();
  });
});

describe("which way starts the arrow", () => {
  const starts = (aims: AimAxis | null, dx: number, dy: number, canDrag = false): boolean => {
    const press = new HoldGesture({ canInspect: true, canDrag, aims });
    press.down(100, 100, false);
    return press.aimStarts(100 + dx, 100 + dy);
  };

  it("keeps a row's sideways swipe and a scrolling table's up and down for scrolling", () => {
    expect(dragAxisOf({ inRow: false, tableScrolls: false })).toBe("any");
    expect(dragAxisOf({ inRow: true, tableScrolls: false })).toBe("upDown");
    expect(dragAxisOf({ inRow: false, tableScrolls: true })).toBe("across");
    expect(dragAxisOf({ inRow: true, tableScrolls: true })).toBeNull();
    expect([starts("upDown", 30, 5, true), starts("upDown", 5, -30, true)]).toEqual([false, true]);
    expect([starts("across", 30, 5), starts("across", 5, 30)]).toEqual([true, false]);
    expect(starts(null, 30, 30)).toBe(false);
  });

  it("stays a scroll once it went the way the table scrolls, whatever way it drifts", () => {
    const press = new HoldGesture({ canInspect: true, canDrag: false, aims: "across" });
    press.down(100, 100, false);
    const path = [
      [100, 130],
      [102, 60],
      [118, 96],
      [180, 100],
    ] as const;
    expect(path.map(([x, y]) => press.aimStarts(x, y))).toEqual([false, false, false, false]);
    press.up(false, 180, 100);
    press.down(100, 100, false);
    expect(press.aimStarts(130, 100)).toBe(true);
  });

  it("starts past the slop, once, and is then no tap and no hold", () => {
    const press = new HoldGesture({ canInspect: true, canDrag: false, aims: "any" });
    press.down(0, 0, false);
    expect(press.aimStarts(HOLD_SLOP_PX - 1, 0)).toBe(false);
    expect(press.aimStarts(HOLD_SLOP_PX, 0)).toBe(true);
    expect(press.aimStarts(40, 0)).toBe(false);
    expect(press.holdElapsed(0, 0, true)).toBe(false);
    expect(press.up(false, 0, 0)).toBe(false);
  });

  it("never starts from a held card, a right click, or a press that stopped a gliding row", () => {
    const held = new HoldGesture({ canInspect: true, canDrag: false, aims: "any" });
    held.down(0, 0, false);
    held.holdElapsed(0, 0, true);
    const right = new HoldGesture({ canInspect: true, canDrag: false, aims: "any" });
    right.down(0, 0, true);
    const caught = new HoldGesture({ canInspect: true, canDrag: true, aims: "upDown" });
    caught.down(0, 0, false);
    caught.caught();
    expect([held, right, caught].map((press) => press.aimStarts(0, 60))).toEqual([false, false, false]);
  });
});

describe("the arrow and its label", () => {
  it("ends with its tip on the target, bowed upward", () => {
    const { shaft, head } = aimCurve({ x: 0, y: 300 }, { x: 600, y: 300 });
    expect(shaft[0]).toEqual({ x: 0, y: 300 });
    expect(head[0]).toEqual({ x: 600, y: 300 });
    expect(Math.min(...shaft.map((point) => point.y))).toBeLessThan(260);
  });

  it("stands above the target and inside the screen", () => {
    const room = { view: { x: 0, y: 0, width: 800, height: 600 }, under: 40, buttons: 500 };
    const size = { width: 200, height: 50 };
    expect(aimLabelPlace({ x: 300, y: 300, width: 100, height: 150 }, size, room)).toEqual({ x: 250, y: 244 });
    // Over the top strip, but never under the menu's buttons.
    expect(aimLabelPlace({ x: 150, y: 50, width: 100, height: 90 }, size, room)).toEqual({ x: 100, y: 6 });
    expect(aimLabelPlace({ x: 740, y: 10, width: 60, height: 90 }, size, room)).toEqual({ x: 594, y: 46 });
  });
});
