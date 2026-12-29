import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardLayout } from "../../view/layout.js";
import type { BoardFrame } from "./context.js";
import { BoardMotion } from "./motion.js";

const settings = { reducedMotion: false };
vi.mock("phaser", () => ({ default: { Input: { Events: { POINTER_DOWN: "pointerdown" } } } }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings, store: { state: { perspectiveId: "p1", game: null } } }),
}));
vi.mock("./loss-callout.js", () => ({
  LossCalloutStrip: class {
    land(): void {}
  },
}));
vi.mock("./table-change-motion.js", () => ({
  TableChangeMotion: class {
    land(): void {}
  },
}));
vi.mock("../../art/card-art.js", () => ({ cardArt: () => ({ request: () => undefined }), drawArt: () => undefined }));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => undefined,
  artLanguageNow: () => "en",
  CARD_BACKS: { player: { key: "player" }, encounter: { key: "encounter" } },
  defaultFaceFor: () => null,
}));
vi.mock("../../ui/widgets.js", () => ({ fitText: () => undefined, hatchRect: () => undefined }));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => undefined }));
vi.mock("../../ui/card-hover-preview.js", () => ({ HoverPreview: class {}, screenHoverArea: () => null }));
vi.mock("../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("./selection.js", () => ({ focusKey: () => "" }));

const card = "webs" as InstanceId;
const game = {
  players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
  instances: { webs: { instanceId: "webs", cardId: "webs", ownerId: "p1" } },
  cardPool: { webs: { type: "upgrade" } },
  encounterDecks: {},
} as unknown as GameState;
const played = {
  type: "cardMoved",
  instanceId: card,
  from: { kind: "hand", playerId: "p1" },
  to: { kind: "playArea", playerId: "p1" },
} as unknown as GameEvent;

const part = (visible = true) => {
  const one = { active: true, visible, setVisible: (on: boolean) => ((one.visible = on), one) };
  return one;
};
const frameWith = (x: number, parts: readonly unknown[] = [], inHand: readonly unknown[] = []) =>
  ({
    handTurns: new Map(),
    hitRects: new Map([[card, { x, y: 0, width: 50, height: 70 }]]),
    focusRects: new Map(),
    pileRects: new Map(),
    inPlay: new Map([[card, parts]]),
    handBoxes: new Map([[card, { list: inHand }]]),
  }) as unknown as BoardFrame;

/** Any drawing call answers with the object itself. */
const anything: unknown = new Proxy(() => undefined, { get: () => () => anything });

function play() {
  const clock = { now: 0 };
  const waiting: { at: number; run: () => void }[] = [];
  const time = {
    get now() {
      return clock.now;
    },
  };
  const tweens = {
    add: ({ duration, onComplete }: { duration: number; onComplete: () => void }) =>
      void waiting.push({ at: clock.now + duration, run: onComplete }),
  };
  const motion = new BoardMotion({
    time,
    add: { graphics: () => anything, container: () => anything },
    tweens,
    textures: { exists: () => false },
    input: { on: () => undefined, off: () => undefined },
  } as never);
  motion.land([played], game, null);
  const draw = (parts: readonly unknown[], inHand: readonly unknown[] = []) => {
    const now = frameWith(400, parts, inHand);
    motion.startTravels(frameWith(0), now, {} as BoardLayout);
    motion.renderTravels(now);
  };
  const wait = (ms: number) => {
    clock.now += ms;
    for (const due of waiting.splice(0))
      if (due.at <= clock.now) due.run();
      else waiting.push(due);
  };
  return { draw, wait };
}

describe("a played card on its way to its place", () => {
  beforeEach(() => void (settings.reducedMotion = false));

  it("leaves the place empty until it lands", () => {
    const { draw, wait } = play();
    const face = part();
    draw([face]);
    expect(face.visible).toBe(false);
    wait(200);
    expect(face.visible).toBe(false);
    wait(20);
    expect(face.visible).toBe(true);
  });

  it("keeps it empty through a redraw in mid-flight, and never shows a part that was hidden for its own reason", () => {
    const { draw, wait } = play();
    draw([part()]);
    wait(100);
    const [face, waitsForItsTurn] = [part(), part(false)];
    draw([face, waitsForItsTurn]);
    expect(face.visible).toBe(false);
    wait(120);
    expect(face.visible).toBe(true);
    expect(waitsForItsTurn.visible).toBe(false);
  });

  it("keeps a fanned hand's card out of sight while its ghost flies to it, so it is not seen twice", () => {
    const { draw, wait } = play();
    const face = part();
    draw([], [face]);
    expect(face.visible).toBe(false);
    wait(220);
    expect(face.visible).toBe(true);
  });

  it("shows the card at once with reduced motion", () => {
    settings.reducedMotion = true;
    const { draw } = play();
    const face = part();
    draw([face]);
    expect(face.visible).toBe(true);
  });
});
