/** What a command shows at its card's hit follows the card's own clock (`board/motion.ts`, `#restamp`). */
import type { GameEvent, GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { BoardMotion } from "./motion.js";

const loose = vi.hoisted(() => ({
  release: () => undefined as void,
  unplayed: () => undefined as void,
  skipped: () => undefined as void,
  struckDelay: 0,
}));

vi.mock("phaser", () => ({ default: {} }));
vi.mock("./loose/motion.js", () => ({
  LooseMotion: class {
    release = () => undefined as void;
    unplayed = () => undefined as void;
    skipped = () => undefined as void;
    struckDelay = () => loose.struckDelay;
    tiltsHome = (id: string) => id === "attacker";
    constructor() {
      Object.assign(loose, {
        skipped: () => this.skipped(),
        release: () => this.release(),
        unplayed: () => this.unplayed(),
      });
    }
    land() {
      return { releaseAt: 820, burst: new Set(), flown: new Set() };
    }
  },
}));
vi.mock("./loss-callout.js", () => ({
  LossCalloutStrip: class {
    land() {}
  },
}));
vi.mock("./table-change-motion.js", () => ({
  TableChangeMotion: class {
    land() {}
  },
}));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false }, store: { state: { perspectiveId: null } } }),
}));
vi.mock("../../art/card-art.js", () => ({ cardArt: () => ({}), drawArt: () => undefined }));
vi.mock("../../art/art-source.js", () => ({ artFor: () => undefined, CARD_BACKS: {}, defaultFaceFor: () => null }));
vi.mock("../../i18n/translate.js", () => ({ t: (key: string) => key }));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => undefined }));
vi.mock("../../ui/card-hover-preview.js", () => ({ HoverPreview: class {}, screenHoverArea: () => null }));
vi.mock("../../ui/widgets.js", () => ({ fitText: () => undefined, hatchRect: () => undefined }));
vi.mock("../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));

const hit = [
  { type: "cardExhausted", instanceId: "ally" },
  { type: "cardExhausted", instanceId: "attacker" },
  { type: "damageDealt", sourceInstanceId: "ally", targetInstanceId: "minion", amount: 2 },
] as unknown as GameEvent[];
const game = { players: [], instances: {} } as unknown as GameState;

function landed() {
  const clock = { now: 1000 };
  const motion = new BoardMotion({ time: clock } as never);
  motion.land(hit, game);
  return { clock, motion };
}

describe("what waits for a card's hit", () => {
  it("is not shown before its time", () => {
    const { motion } = landed();
    expect(motion.hpTick("minion" as never)).toBeNull();
    expect(motion.exhaustMotion("ally" as never)).toBeNull();
  });

  it("starts when the card's clock lets it go, however far that is from the scene's", () => {
    const { clock, motion } = landed();
    clock.now = 1100;
    loose.release();
    expect(motion.hpTick("minion" as never)).not.toBeNull();
    expect(motion.exhaustMotion("ally" as never)).not.toBeNull();
    clock.now = 5000;
    // Started at 1100, not at the 1820 it was first set for: over by now either way.
    expect(motion.hpTick("minion" as never)).toBeNull();
  });

  it("plays no exhaust turn for an attacker, which the table shows exhausted once its copy is home", () => {
    const { clock, motion } = landed();
    clock.now = 1100;
    loose.release();
    expect(motion.exhaustMotion("attacker" as never)).toBeNull();
  });

  it("never plays once it is cut short", () => {
    const { clock, motion } = landed();
    loose.unplayed();
    clock.now = 1900;
    expect(motion.hpTick("minion" as never)).toBeNull();
    expect(motion.exhaustMotion("ally" as never)).toBeNull();
  });
});

describe("a card's shake and flash on a table of loose cards", () => {
  it("counts from its own blow, which a second actor's comes to later", () => {
    const { clock, motion } = landed();
    loose.struckDelay = 300;
    expect(motion.struckAt("minion" as never)).toBeNull();
    clock.now = 1100;
    loose.release();
    expect(motion.struckAt("minion" as never)).toBe(-300);
    clock.now = 1450;
    expect(motion.struckAt("minion" as never)).toBe(50);
    loose.struckDelay = 0;
  });

  it("is not played again once a press has cut the motion short", () => {
    const { clock, motion } = landed();
    clock.now = 1100;
    loose.release();
    expect(motion.struckAt("minion" as never)).toBe(0);
    loose.skipped();
    expect(motion.struckAt("minion" as never)).toBeNull();
  });
});
