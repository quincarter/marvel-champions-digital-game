import { describe, expect, it, vi } from "vitest";
import type { InstanceId } from "@mc/engine";

vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => undefined }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../side-picture.js", () => ({ poseSidePicture: () => undefined }));

import type { SpecialAct } from "../../../view/loose-motion-special.js";
import { drawSpecial, type SpecialDraw } from "./motion-special.js";

/** A copy that remembers whether it shows. */
function copy() {
  const node = {
    visible: true,
    setVisible: (on: boolean) => ((node.visible = on), node),
    setPosition: () => node,
    setScale: () => node,
    setAlpha: () => node,
    setAngle: () => node,
  };
  return node;
}

const rect = { x: 0, y: 0, width: 100, height: 140 };
const travel: Extract<SpecialAct, { kind: "travel" }> = {
  kind: "travel",
  card: "gift" as InstanceId,
  from: { kind: "pile", pile: "separateDeck" },
  to: { kind: "card", id: "gift" as InstanceId },
  face: "front",
  held: true,
  off: 0,
  flip: { at: 315, half: 135 },
  start: 150,
  land: 1500,
  end: 1800,
  word: null,
  tableAt: 820,
};

function drawn(act: SpecialAct) {
  const copies: { look: string; node: ReturnType<typeof copy> }[] = [];
  const slot = copy();
  const run: ((at: number) => void)[] = [];
  drawSpecial(
    {
      still: false,
      scene: { scale: { gameSize: { width: 1440, height: 900 } } },
      rect: () => rect,
      card: (_id: InstanceId, _rect: unknown, look: string) => {
        const node = copy();
        copies.push({ look, node });
        return node;
      },
      slot: () => slot,
      place: (each: (at: number) => void) => run.push(each),
    } as unknown as SpecialDraw,
    act,
  );
  return { copies, slot, at: (now: number) => run.forEach((each) => each(now)) };
}

describe("a card turning over on its way", () => {
  it("shows its back first, then its face", () => {
    const { copies, at } = drawn(travel);
    const shown = () => copies.filter((each) => each.node.visible).map((each) => each.look);
    at(200);
    expect(shown()).toEqual(["back"]);
    at(400);
    expect(shown()).toEqual(["after"]);
  });

  it("leaves its place empty from when the table is let go, though it has yet to set off", () => {
    const { slot, at } = drawn({ ...travel, start: 970, tableAt: 820, land: 2500, end: 2800 });
    at(819);
    expect(slot.visible).toBe(false);
    at(820);
    expect(slot.visible).toBe(true);
  });
});

describe("the stats after a change of form", () => {
  it("jump one after the other once the new face is up", () => {
    const sizes: number[] = [1, 1];
    const run: ((at: number) => void)[] = [];
    const form: SpecialAct = {
      kind: "form",
      card: "hero" as InstanceId,
      playerId: "p1" as never,
      style: "flip",
      tint: 0,
      word: null,
      wordAt: 0,
      source: null,
      start: 0,
      turn: 230,
      end: 650,
      tableAt: 230,
    };
    drawSpecial(
      {
        still: false,
        seat: "p1",
        rect: () => rect,
        side: () => ({ picture: null, card: null }),
        place: (each: (at: number) => void) => run.push(each),
        powers: () => sizes.map((_, i) => (size: number) => (sizes[i] = size)),
      } as unknown as SpecialDraw,
      form,
    );
    const at = (now: number) => (run.forEach((each) => each(now)), [...sizes]);
    expect(at(440)).toEqual([1, 1]);
    const [first, second] = at(500);
    expect(first).toBeGreaterThan(1);
    expect(second).toBe(1);
    expect(at(900)).toEqual([1, 1]);
  });
});

describe("an energy form's stats", () => {
  it("wait until 600 ms, as drawn", () => {
    let size = 1;
    const run: ((at: number) => void)[] = [];
    drawSpecial(
      {
        still: false,
        seat: "p1",
        rect: () => rect,
        side: () => ({ picture: null, card: null }),
        place: (each: (at: number) => void) => run.push(each),
        powers: () => [(next: number) => (size = next)],
      } as unknown as SpecialDraw,
      {
        kind: "form",
        card: "hero" as InstanceId,
        playerId: "p1" as never,
        style: "energy",
        tint: 0,
        word: null,
        wordAt: 0,
        source: null,
        start: 0,
        turn: 230,
        end: 650,
        tableAt: 230,
      } as Extract<SpecialAct, { kind: "form" }>,
    );
    const at = (now: number) => (run.forEach((each) => each(now)), size);
    expect(at(590)).toBe(1);
    expect(at(700)).toBeGreaterThan(1);
  });
});
