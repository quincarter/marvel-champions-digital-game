import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { pressHeading, StackState, type StackGroup } from "./stack-state.js";

const ids = (...names: string[]): InstanceId[] => names as InstanceId[];
const [a, b, c] = ids("a", "b", "c") as [InstanceId, InstanceId, InstanceId];

it("keeps the card in front as others come and go, and takes the next one once it leaves", () => {
  const state = new StackState(() => {});
  expect(state.frontOf("ally", [a, b, c], null)).toBe(0);
  state.bring("ally", b, 1);
  expect(state.frontOf("ally", ids("new", "a", "b", "c"), null)).toBe(2);
  expect(state.frontOf("ally", [a, c], null)).toBe(1);
  expect(state.frontOf("ally", [a], null)).toBe(0);
});

it("brings a card forward as focus comes to it, and lets a swipe move on from there", () => {
  const state = new StackState(() => {});
  expect(state.frontOf("upgrade", [a, b, c], c)).toBe(2);
  state.bring("upgrade", b, 1);
  expect(state.frontOf("upgrade", [a, b, c], c)).toBe(1);
});

it("asks for a redraw only when another card comes forward", () => {
  const redraw = vi.fn();
  const state = new StackState(redraw);
  state.bring("enemies", a, 0);
  state.bring("enemies", a, 0);
  expect(redraw).toHaveBeenCalledTimes(1);
});

describe("the group that is out", () => {
  const table = () => {
    const state = new StackState(() => {});
    const draw = (asked: readonly string[] | null, seat = "p1", folded = true) => {
      state.asks(asked, seat);
      state.lies("enemies", [a, b], folded);
      state.mayOpen("enemies", true);
      state.lies("schemes", [c], folded);
    };
    draw(null);
    return { state, draw };
  };

  it("is one at a time, and stays folded once it is folded", () => {
    const { state, draw } = table();
    state.toggle("enemies");
    state.toggle("schemes");
    expect(state.opened).toBe("schemes");
    expect(state.close()).toBe(true);
    draw(null);
    expect(state.opened).toBeNull();
    expect(state.close()).toBe(false);
  });

  it("fans out for a question about its cards, and folds again after it", () => {
    const { state, draw } = table();
    draw([a, b]);
    expect(state.opened).toBe("enemies");
    draw(null);
    expect(state.opened).toBeNull();
  });

  it("lights cards in more than one group where they lie", () => {
    const { state, draw } = table();
    draw([a, b, c]);
    expect(state.opened).toBeNull();
  });

  it("folds the group the player opened when it hides a card asked about", () => {
    const state = new StackState(() => {});
    const draw = (asked: readonly string[] | null) => {
      state.asks(asked, "p1");
      state.lies("enemies", [a, b], true);
      state.lies("schemes", [c], true, true);
    };
    draw(null);
    state.toggle("enemies");
    draw([c]);
    expect(state.opened).toBeNull();
  });

  it("does not come out again once the player folds it while the question stands", () => {
    const { state, draw } = table();
    draw([a, b]);
    state.close();
    draw([a, b]);
    expect(state.opened).toBeNull();
  });

  it("leaves whole cards as they are, and a group the player opened out after the question", () => {
    const { state, draw } = table();
    draw(null, "p1", false);
    draw([a, b], "p1", false);
    expect(state.opened).toBeNull();
    draw(null);
    state.toggle("enemies");
    draw([a, b]);
    draw(null);
    expect(state.opened).toBe("enemies");
  });

  it("fans out for a question already standing on a seat's first table", () => {
    const redraw = vi.fn();
    const state = new StackState(redraw);
    const draw = (seat: string) => {
      state.asks([a, b], seat);
      state.lies("enemies", [a, b], true);
      state.mayOpen("enemies", true);
    };
    draw("p1");
    expect(redraw).toHaveBeenCalledTimes(1);
    draw("p1");
    expect(state.opened).toBe("enemies");
    draw("p2");
    expect(state.opened).toBeNull();
    draw("p2");
    expect(state.opened).toBe("enemies");
  });

  it("does not carry over to the next player's table", () => {
    const { state, draw } = table();
    state.toggle("enemies");
    draw(null, "p2");
    expect(state.opened).toBeNull();
    draw(null, "p1");
    expect(state.opened).toBeNull();
  });
});

it("brings the card holding what is asked about to the front", () => {
  const state = new StackState(() => {});
  state.frontOf("schemes", [a, b], null);
  state.asks([c], "p1");
  state.holderAnswers("schemes", [
    { id: a, holds: [] },
    { id: b, holds: [c] },
  ]);
  expect(state.frontOf("schemes", [a, b], null)).toBe(1);
});

it.each([false, null])("does not open a group the table may not fan out, or that never said it may: %s", (may) => {
  const sound = vi.fn();
  const state = new StackState(() => {}, sound);
  const draw = (asked: readonly string[] | null) => {
    state.asks(asked, "p1");
    state.lies("enemies", [a, b], true);
    if (may !== null) state.mayOpen("enemies", may);
  };
  draw(null);
  draw([a, b]);
  expect(state.opened).toBeNull();
  expect(sound).not.toHaveBeenCalled();
});

it("brings a card forward in each group holding one asked about", () => {
  const state = new StackState(() => {});
  state.asks([c], "p1");
  for (const group of ["ally", "upgrade"] as const) {
    state.frontOf(group, [a, b], null);
    state.holderAnswers(group, [
      { id: a, holds: [] },
      { id: b, holds: [c] },
    ]);
    expect(state.frontOf(group, [a, b], null)).toBe(1);
  }
});

describe("a press on a group's heading", () => {
  const press = (cardGroups: Parameters<typeof pressHeading>[0], group: StackGroup) => {
    const toggle = vi.fn();
    const sheet = vi.fn();
    pressHeading(cardGroups, { toggle }, group, sheet);
    return toggle.mock.calls.length === 1 && sheet.mock.calls.length === 0 ? "fans" : "lists";
  };
  it("fans it out where the table has the room, and lists its cards where it has none", () => {
    expect(press({ opens: true }, "upgrade")).toBe("fans");
    expect(press({ opens: false }, "upgrade")).toBe("lists");
    expect(press(undefined, "upgrade")).toBe("lists");
  });
  it("lists a villain's group that would show no more, and still fans out what one of its minions holds", () => {
    const stays = { opens: true, stays: ["enemies"] } as const;
    expect(press(stays, "enemies")).toBe("lists");
    expect(press(stays, "on:minion" as StackGroup)).toBe("fans");
    expect(press(stays, "schemes")).toBe("fans");
  });
});

it("opens a group with the card in front that led the stack it shares, and leaves the rest as they were", () => {
  const state = new StackState(() => {});
  // As the shared stack [a, b | c] is drawn after each swipe.
  state.bring("villain", b, 1);
  state.keepsFront("attached", b, 1);
  state.bring("villain", c, 2);
  state.keepsFront("environments", c, 0);
  state.toggle("environments");
  expect(state.frontOf("environments", [c], null)).toBe(0);
  expect(state.frontOf("attached", [a, b], null)).toBe(1);
  state.close();
  expect(state.frontOf("villain", [a, b, c], null)).toBe(2);
});
