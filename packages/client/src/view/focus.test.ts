/**
 * The keyboard route. A canvas has no focus order of its own, so this is the
 * only thing standing between a keyboard player and a board they cannot use.
 */

import { describe, expect, test } from "vitest";
import type { InstanceId } from "@mc/engine";
import {
  firstBarStop,
  heldBarStop,
  BUTTON_ONLY_SELECTIONS,
  focusOrder,
  primaryPressOf,
  questionStartFocus,
  sameTarget,
  stepFocus,
  turnKeyOf,
  turnStartFocus,
  focusAfterStory,
  withBarStops,
  type FocusTarget,
} from "./focus.js";
import type { BasicAction, Highlights } from "./highlights.js";

const id = (value: string): InstanceId => value as InstanceId;

const marksWith = (actions: readonly BasicAction[]): Highlights => ({
  yourTurn: true,
  playable: new Set(),
  unplayable: new Map(),
  usableAbilities: new Set(),
  anyTarget: new Set(),
  blocked: new Map(),
  basics: actions.map((action) => ({ action, enabled: true, reason: null, code: null, targets: [] })),
  openChoice: null,
});

describe("focusOrder", () => {
  test("runs the hand first, then the action bar", () => {
    const order = focusOrder({ kind: "idle", hand: [id("a"), id("b")] }, marksWith(["attack", "endTurn"]));
    expect(order).toEqual<FocusTarget[]>([
      { kind: "card", instanceId: id("a") },
      { kind: "card", instanceId: id("b") },
      { kind: "basic", action: "attack" },
      { kind: "basic", action: "endTurn" },
    ]);
  });

  test("leaves off a basic action whose button is not drawn", () => {
    const order = focusOrder(
      { kind: "idle", hand: [], basicDrawn: (action) => action !== "thwart" },
      marksWith(["attack", "thwart", "endTurn"]),
    );
    expect(order).toEqual<FocusTarget[]>([
      { kind: "basic", action: "attack" },
      { kind: "basic", action: "endTurn" },
    ]);
  });

  test("puts Undo just before End turn while the bar draws it", () => {
    const order = focusOrder({ kind: "idle", hand: [], undo: true }, marksWith(["attack", "endTurn"]));
    expect(order).toEqual<FocusTarget[]>([
      { kind: "basic", action: "attack" },
      { kind: "undo" },
      { kind: "basic", action: "endTurn" },
    ]);
  });

  test("keeps an unusable control on the route, because its reason lives there", () => {
    const marks = marksWith(["attack"]);
    const disabled: Highlights = {
      ...marks,
      basics: [
        { action: "attack", enabled: false, reason: "already exhausted", code: "already_exhausted", targets: [] },
      ],
    };
    expect(focusOrder({ kind: "idle", hand: [] }, disabled)).toEqual([{ kind: "basic", action: "attack" }]);
  });

  test("puts a card in play with a usable ability between the hand and the action bar", () => {
    const marks: Highlights = { ...marksWith(["attack", "endTurn"]), usableAbilities: new Set([id("villain")]) };
    const order = focusOrder({ kind: "idle", hand: [id("a")] }, marks);
    expect(order).toEqual<FocusTarget[]>([
      { kind: "card", instanceId: id("a") },
      { kind: "card", instanceId: id("villain") },
      { kind: "basic", action: "attack" },
      { kind: "basic", action: "endTurn" },
    ]);
  });

  test("doesn't focus a hand card twice, if it were ever also a usable-ability id", () => {
    const marks: Highlights = { ...marksWith(["endTurn"]), usableAbilities: new Set([id("a")]) };
    const order = focusOrder({ kind: "idle", hand: [id("a")] }, marks);
    expect(order.filter((target) => target.kind === "card")).toEqual([{ kind: "card", instanceId: id("a") }]);
  });

  test("narrows to the targets while one is being chosen, plus Cancel at the end", () => {
    const order = focusOrder({ kind: "targeting", targets: [id("villain")] }, marksWith(["attack", "endTurn"]));
    // Stepping through an action bar you can't use to reach the one target you
    // can is worse than no keyboard support. Cancel is still reachable by tab,
    // not only by Escape, since the targeting panel draws it as a real control.
    expect(order).toEqual([{ kind: "card", instanceId: id("villain") }, { kind: "cancel" }]);
  });

  test("a multi-pick panel puts its Confirm between the cards and Cancel, and focus on it survives a redraw", () => {
    const order = focusOrder(
      { kind: "targeting", targets: [id("a1"), id("a2")], confirm: true },
      marksWith(["attack", "endTurn"]),
    );
    expect(order).toEqual([
      { kind: "card", instanceId: id("a1") },
      { kind: "card", instanceId: id("a2") },
      { kind: "confirm" },
      { kind: "cancel" },
    ]);
    expect(sameTarget({ kind: "confirm" }, { kind: "confirm" })).toBe(true);
    expect(sameTarget({ kind: "confirm" }, { kind: "cancel" })).toBe(false);
  });

  test("narrows to what can pay while a payment is open", () => {
    const order = focusOrder({ kind: "paying", sources: [id("r1"), id("r2")] }, marksWith(["attack"]));
    expect(order.map((target) => (target.kind === "card" ? target.instanceId : null))).toEqual([id("r1"), id("r2")]);
  });
});

describe("stepFocus", () => {
  const order: FocusTarget[] = [
    { kind: "card", instanceId: id("a") },
    { kind: "basic", action: "attack" },
  ];

  test("wraps in both directions", () => {
    expect(stepFocus(order, 1, 1)).toBe(0);
    expect(stepFocus(order, 0, -1)).toBe(1);
  });

  test("enters at the start going forward and at the end going back", () => {
    expect(stepFocus(order, -1, 1)).toBe(0);
    expect(stepFocus(order, -1, -1)).toBe(1);
  });

  test("has nowhere to go when nothing is focusable", () => {
    expect(stepFocus([], -1, 1)).toBe(-1);
  });
});

describe("firstBarStop", () => {
  test("a bar focus goes back to the first stop when a new prompt opens; other focus stays", () => {
    expect(firstBarStop({ kind: "bar", index: 3 })).toEqual({ kind: "bar", index: 0 });
    expect(firstBarStop({ kind: "cancel" })).toEqual({ kind: "cancel" });
  });
});

describe("heldBarStop", () => {
  const held = { index: 1, key: "payer:b" };
  const ring = { kind: "bar", index: 1 } as const;
  const [a, b, c, pay] = [{ key: "payer:a" }, { key: "payer:b" }, { key: "payer:c" }, {}];

  test("a payment's Pay coming in before its cards, and going again, leaves the ring on the same card", () => {
    expect(heldBarStop(ring, held, [pay, a, b, c])).toEqual({ kind: "bar", index: 2 });
    expect(heldBarStop({ kind: "bar", index: 2 }, { index: 2, key: "payer:b" }, [a, b, c])).toEqual(ring);
    expect(heldBarStop(ring, held, [a, b, c])).toBe(ring);
    // The last card of the bar, whose old place is past the end once Pay is gone.
    expect(heldBarStop({ kind: "bar", index: 3 }, { index: 3, key: "payer:c" }, [a, b, c])).toEqual({
      kind: "bar",
      index: 2,
    });
  });

  test("no other button takes the ring of one that is gone", () => {
    expect(heldBarStop({ kind: "bar", index: 0 }, { index: 0, key: undefined }, [a, b, c])).toBeNull();
    expect(heldBarStop(ring, held, [pay, a, c])).toBeNull();
  });

  test("a step to another stop, and a bar whose stops have no names, are left alone", () => {
    expect(heldBarStop({ kind: "bar", index: 2 }, held, [a, b, c])).toEqual({ kind: "bar", index: 2 });
    expect(heldBarStop(ring, { index: 1, key: undefined }, [{}, {}])).toBe(ring);
    expect(heldBarStop({ kind: "cancel" }, held, [])).toEqual({ kind: "cancel" });
    expect(heldBarStop(null, held, [])).toBeNull();
  });
});

describe("sameTarget", () => {
  test("tells two stops of one kind apart, so Tab steps past each", () => {
    const route = [
      { kind: "playGroup", group: "ally" },
      { kind: "playGroup", group: "support" },
      { kind: "strip", key: "a" },
      { kind: "strip", key: "b" },
      { kind: "scenarioArea", name: "a" },
      { kind: "scenarioArea", name: "b" },
      { kind: "identityNotes", instanceId: "a" as InstanceId },
      { kind: "identityNotes", instanceId: "b" as InstanceId },
    ] as const;
    route.forEach((stop, index) => expect(route.findIndex((other) => sameTarget(other, stop))).toBe(index));
  });

  test("survives a redraw by identity, not by position", () => {
    expect(sameTarget({ kind: "card", instanceId: id("a") }, { kind: "card", instanceId: id("a") })).toBe(true);
    expect(sameTarget({ kind: "card", instanceId: id("a") }, { kind: "card", instanceId: id("b") })).toBe(false);
    expect(sameTarget({ kind: "basic", action: "attack" }, { kind: "card", instanceId: id("a") })).toBe(false);
    expect(sameTarget(null, { kind: "basic", action: "attack" })).toBe(false);
    expect(sameTarget({ kind: "cancel" }, { kind: "cancel" })).toBe(true);
    expect(sameTarget({ kind: "cancel" }, { kind: "basic", action: "attack" })).toBe(false);
  });
});

describe("Team-Up ring focus stops", () => {
  test("rings are the last stops of the idle route, after the basics, and only when the board shows them", () => {
    const order = focusOrder({ kind: "idle", hand: [id("a")], teamUps: ["gambit-rogue"] }, null);
    expect(order.at(-1)).toEqual({ kind: "teamUp", pairKey: "gambit-rogue" });
    expect(order[0]).toEqual({ kind: "card", instanceId: id("a") });
    expect(focusOrder({ kind: "idle", hand: [id("a")] }, null).some((t) => t.kind === "teamUp")).toBe(false);
  });

  test("a ring is never a stop while a decision narrows the route", () => {
    const order = focusOrder({ kind: "targeting", targets: [id("x")] }, null);
    expect(order.some((t) => t.kind === "teamUp")).toBe(false);
  });

  test("two rings are the same stop only for the same pair", () => {
    expect(sameTarget({ kind: "teamUp", pairKey: "a" }, { kind: "teamUp", pairKey: "a" })).toBe(true);
    expect(sameTarget({ kind: "teamUp", pairKey: "a" }, { kind: "teamUp", pairKey: "b" })).toBe(false);
    expect(sameTarget({ kind: "teamUp", pairKey: "a" }, { kind: "cancel" })).toBe(false);
  });
});

describe("focus route and cards with no tile", () => {
  test("a usable card with no tile or chip is not a stop; one with a chip is", () => {
    const marks: Highlights = { ...marksWith(["endTurn"]), usableAbilities: new Set([id("chip"), id("nowhere")]) };
    const order = focusOrder({ kind: "idle", hand: [], tiled: (card) => card === id("chip") }, marks);
    expect(order).toEqual([
      { kind: "card", instanceId: id("chip") },
      { kind: "basic", action: "endTurn" },
    ]);
  });
});

describe("the table's cards on the idle route", () => {
  test("follow the hand and discard in table order, before the basics, each once and only while tiled", () => {
    const marks: Highlights = { ...marksWith(["endTurn"]), usableAbilities: new Set([id("ally"), id("teammate")]) };
    const order = focusOrder(
      {
        kind: "idle",
        hand: [id("h")],
        discard: true,
        encounterDeck: true,
        victoryDisplay: true,
        scenarioAreas: ["collection"],
        table: [id("villain"), id("ally"), id("offscreen"), id("scheme")],
        tiled: (card) => card !== id("offscreen"),
      },
      marks,
    );
    expect(order).toEqual([
      { kind: "card", instanceId: id("h") },
      { kind: "discard" },
      { kind: "card", instanceId: id("villain") },
      { kind: "card", instanceId: id("ally") },
      { kind: "card", instanceId: id("scheme") },
      // A usable card the table list does not name still comes after it.
      { kind: "card", instanceId: id("teammate") },
      { kind: "encounterDeck" },
      { kind: "scenarioArea", name: "collection" },
      { kind: "victoryDisplay" },
      { kind: "basic", action: "endTurn" },
    ]);
  });
});

test("the play area's Sort button (#1584) is a stop after the table's cards, only while drawn", () => {
  const route = (playAreaSort: boolean) =>
    focusOrder(
      {
        kind: "idle",
        hand: [id("h")],
        table: [id("ally")],
        victoryDisplay: true,
        ...(playAreaSort ? { playAreaSort: true as const } : {}),
      },
      marksWith(["endTurn"]),
    ).map((target) => target.kind);
  expect(route(true)).toEqual(["card", "card", "playAreaSort", "victoryDisplay", "basic"]);
  expect(route(false)).not.toContain("playAreaSort");
});

test("a table of loose cards gives each group heading a stop, in order, after the cards and before Sort", () => {
  const order = focusOrder(
    { kind: "idle", hand: [], table: [id("ally")], playGroups: ["ally", "upgrade"], playAreaSort: true },
    marksWith([]),
  );
  const stops = order.map((target) => (target.kind === "playGroup" ? `group ${target.group}` : target.kind));
  expect(stops.slice(0, 4)).toEqual(["card", "group ally", "group upgrade", "playAreaSort"]);
});

describe("the X picker's stops", () => {
  test("lead the paying route, before the sources", () => {
    const order = focusOrder({ kind: "paying", sources: [id("r1")], x: true }, marksWith(["attack"]));
    expect(order.map((target) => target.kind)).toEqual(["xLess", "xMore", "card"]);
  });
});

describe("a decision's bar on the route", () => {
  const card = (value: string): FocusTarget => ({ kind: "card", instanceId: id(value) });

  test("the bar's buttons come after the route and before Cancel, which appears once", () => {
    const route = [card("a"), { kind: "cancel" } as FocusTarget];
    expect(withBarStops(route, { count: 2, cancel: true })).toEqual([
      card("a"),
      { kind: "bar", index: 0 },
      { kind: "bar", index: 1 },
      { kind: "cancel" },
    ]);
    // No Cancel on the route or the bar: none is added. One on the bar alone is.
    expect(withBarStops([card("a")], { count: 1, cancel: false })).toEqual([card("a"), { kind: "bar", index: 0 }]);
    expect(withBarStops([card("a")], { count: 0, cancel: true })).toEqual([card("a"), { kind: "cancel" }]);
  });

  test("the button-only decisions have no table stops of their own", () => {
    expect([...BUTTON_ONLY_SELECTIONS].sort()).toEqual([
      "choosingCostHelp",
      "choosingCostSelection",
      "choosingCounterTypes",
      "choosingForm",
      "choosingSearched",
      "confirmingAllianceHelp",
      "warned",
    ]);
    expect(withBarStops([], { count: 2, cancel: true }).map((target) => target.kind)).toEqual(["bar", "bar", "cancel"]);
  });

  test("the discard pile is a stop right after the hand, only while it has a card", () => {
    const withPile = focusOrder({ kind: "idle", hand: [id("a"), id("b")], discard: true }, marksWith([]));
    expect(withPile.slice(0, 3)).toEqual([
      { kind: "card", instanceId: id("a") },
      { kind: "card", instanceId: id("b") },
      { kind: "discard" },
    ]);
    expect(focusOrder({ kind: "idle", hand: [id("a")] }, marksWith([])).some((t) => t.kind === "discard")).toBe(false);
  });

  test("a turn starts on the first card in hand, else with nothing focused", () => {
    const route: FocusTarget[] = [{ kind: "basic", action: "endTurn" }];
    const withHand: FocusTarget[] = [{ kind: "card", instanceId: id("a") }, ...route];
    expect(turnStartFocus([id("a"), id("b")], withHand)).toEqual({ kind: "card", instanceId: id("a") });
    // A decision narrowed the route to its answers, or the hand can't be played: no stop is picked for the player.
    expect(turnStartFocus([id("a")], route)).toBeNull();
    expect(turnStartFocus([], route)).toBeNull();
    expect(turnStartFocus([], [])).toBeNull();
  });

  test("a story line is a stop just before the hand, only while one is drawn", () => {
    const route = focusOrder({ kind: "idle", hand: [id("a")], story: true }, marksWith([]));
    expect(route.slice(0, 2)).toEqual([{ kind: "story" }, { kind: "card", instanceId: id("a") }]);
    expect(focusOrder({ kind: "idle", hand: [id("a")] }, marksWith([])).some((t) => t.kind === "story")).toBe(false);
  });

  test("the mission card's buttons come first, then the story line and its rule note", () => {
    const route = focusOrder(
      { kind: "idle", hand: [id("a")], story: true, storyGuide: true, missionCard: ["guide", "close"] },
      marksWith([]),
    );
    expect(route.slice(0, 5)).toEqual([
      { kind: "missionCard", button: "guide" },
      { kind: "missionCard", button: "close" },
      { kind: "story" },
      { kind: "storyGuide" },
      { kind: "card", instanceId: id("a") },
    ]);
    expect(sameTarget(route[0]!, route[1]!)).toBe(false);
  });

  test("a story line leaving gives focus back, else the start of the hand", () => {
    const end: FocusTarget = { kind: "basic", action: "endTurn" };
    const card: FocusTarget = { kind: "card", instanceId: id("a") };
    expect(focusAfterStory(end, [id("a")], [card, end])).toEqual(end);
    expect(focusAfterStory(end, [id("a")], [card])).toEqual(card);
    expect(focusAfterStory(null, [id("a")], [card])).toEqual(card);
  });

  test("the turn key is the active player's turn and round, null outside a player turn", () => {
    const turn = { phase: "player", kind: "turn", activePlayerId: "p1" };
    expect(turnKeyOf({ round: 2, step: turn })).toBe("p1|2");
    expect(turnKeyOf({ round: 2, step: { ...turn, activePlayerId: "p2" } })).toBe("p2|2");
    expect(turnKeyOf({ round: 2, step: { phase: "villain", kind: "boost" } })).toBeNull();
  });

  test("the music note ends the idle route", () => {
    const route = focusOrder({ kind: "idle", hand: [id("a")], music: true }, marksWith([]));
    expect(route.at(-1)).toEqual({ kind: "music" });
    expect(focusOrder({ kind: "idle", hand: [id("a")] }, marksWith([])).some((t) => t.kind === "music")).toBe(false);
  });
  test("the dark mode button sits just before the note (#735)", () => {
    const route = focusOrder({ kind: "idle", hand: [id("a")], music: true, theme: true }, marksWith([]));
    expect(route.slice(-2)).toEqual([{ kind: "theme" }, { kind: "music" }]);
    // The watch eye (#876) comes just before the dark mode button, and only while a live room draws it.
    const withWatch = focusOrder(
      { kind: "idle", hand: [id("a")], watch: true, theme: true, music: true },
      marksWith([]),
    );
    expect(withWatch.slice(-3)).toEqual([{ kind: "watch" }, { kind: "theme" }, { kind: "music" }]);
    expect(focusOrder({ kind: "idle", hand: [id("a")] }, marksWith([])).some((t) => t.kind === "theme")).toBe(false);
  });

  test("Start presses the forward button when it is ready, and falls back to Pause when it is not", () => {
    const stops = [
      { primary: false, enabled: true },
      { primary: true, enabled: true },
    ];
    expect(primaryPressOf("paying", stops)).toEqual({ kind: "bar", index: 1 });
    expect(primaryPressOf("paying", [{ primary: true, enabled: false }])).toBeNull();
    expect(primaryPressOf("idle", stops)).toBeNull();
    expect(primaryPressOf("choosingInPlayCost", [], true)).toEqual({ kind: "confirmPick" });
    expect(primaryPressOf("dividingPower", [], true)).toEqual({ kind: "confirmPick" });
    expect(primaryPressOf("choosingInPlayCost", [], false)).toBeNull();
    expect(primaryPressOf("dividingPower", [])).toBeNull();
    expect(primaryPressOf("targeting", [])).toBeNull();
  });
});

test("the hand's Sort button (#1584) is a stop just after the hand's cards, only while drawn", () => {
  const route = (handSort: boolean) =>
    focusOrder(
      {
        kind: "idle",
        hand: [id("h1"), id("h2")],
        table: [id("ally")],
        discard: true,
        ...(handSort ? { handSort: true as const } : {}),
      },
      marksWith(["endTurn"]),
    ).map((target) => target.kind);
  expect(route(true)).toEqual(["card", "card", "handSort", "discard", "card", "basic"]);
  expect(route(false)).not.toContain("handSort");
});

test("the × beside an empty play area's text is a stop after the table's cards, only while drawn", () => {
  const route = (hint: boolean) =>
    focusOrder(
      { kind: "idle", hand: [id("h1")], table: [id("villain")], ...(hint ? { playAreaHint: true as const } : {}) },
      marksWith(["endTurn"]),
    ).map((target) => target.kind);
  expect(route(true)).toEqual(["card", "card", "playAreaHint", "basic"]);
  expect(route(false)).not.toContain("playAreaHint");
});

describe("where a controller's ring goes as a question opens", () => {
  const order: readonly FocusTarget[] = [
    { kind: "card", instanceId: id("a") },
    { kind: "card", instanceId: id("b") },
    { kind: "bar", index: 0 },
    { kind: "bar", index: 1 },
    { kind: "cancel" },
  ];
  const stops = (pay: boolean) => [
    { primary: true, enabled: pay },
    { primary: false, enabled: true },
  ];
  const all = () => true;

  test("the forward button once it can be pressed, else the first card", () => {
    expect(questionStartFocus(order, stops(true), all)).toEqual({ kind: "bar", index: 0 });
    expect(questionStartFocus(order, stops(false), all)).toEqual({ kind: "card", instanceId: "a" });
  });

  test("skips a card that shows no ring", () => {
    const scrolled = (target: FocusTarget) => target.kind !== "card" || target.instanceId !== "a";
    expect(questionStartFocus(order, stops(false), scrolled)).toEqual({ kind: "card", instanceId: "b" });
  });

  test("with the last card of the hand played, a card of the table", () => {
    const idle = focusOrder({ kind: "idle", hand: [], music: true, table: [id("villain")] }, marksWith(["endTurn"]));
    expect(questionStartFocus(idle, [], all)).toEqual({ kind: "card", instanceId: "villain" });
  });

  test("with buttons alone, the first that can be pressed, and Cancel when none can", () => {
    const buttons = order.slice(2);
    expect(questionStartFocus(buttons, stops(false), all)).toEqual({ kind: "bar", index: 1 });
    expect(questionStartFocus([{ kind: "cancel" }], [], all)).toEqual({ kind: "cancel" });
    expect(questionStartFocus(order, stops(true), () => false)).toBeNull();
  });
});
