import type Phaser from "phaser";
import type { GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { seedTrorsComposed, type DesignRunStop } from "../../../campaign/dev-fixtures.js";
import type { SessionState } from "../../../store/session-store.js";
import type { Rect } from "../../../view/layout.js";
import { battlesOf, clear, heroForm } from "../../../view/battle-story-testing.js";
import { BoardCellDoorMount } from "./cell-door-mount.js";
import type { SceneryOverView } from "./table-scenery.js";

// The door draws with Phaser and reads the app's session: both are stood in for, and only where it stands is read.
const session = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock("../../../session.js", () => ({
  appSession: () => ({ store: { state: session.state }, settings: { reducedMotion: true } }),
}));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => ({ request: () => null }), drawArt: () => null }));
vi.mock("../../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => {} }));
vi.mock("../../hand-privacy-here.js", () => ({ handVisibleHere: () => true }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));

const { battle } = battlesOf<DesignRunStop>("trors", seedTrorsComposed);

/** A game object that takes any call and hands itself back. */
const drawn = (): unknown => {
  const object: unknown = new Proxy({}, { get: (_, key) => (key === "width" || key === "height" ? 20 : () => object) });
  return object;
};
const scene = {
  add: { graphics: drawn, text: drawn },
  scene: { isActive: () => false },
  children: { list: [] },
} as unknown as Phaser.Scene;

const viewport: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const view = (slot: Rect | null, reserved: readonly Rect[]): SceneryOverView => ({
  viewport,
  slot,
  focusRects: new Map(),
  taken: () => [],
  visible: true,
  redraw: () => {},
  seat: null,
  ground: () => ({ panels: [], reserved, scrollY: 0, sliding: false, tab: null }),
});

/** A door that has begun to open, for Hydra Prison's captives. */
async function opening(): Promise<BoardCellDoorMount> {
  const before = heroForm(await battle("afterIssue3"));
  const { state, events } = clear(before, "04122");
  const update = (version: number, game: GameState): SessionState =>
    ({ game, version, resumedHistory: [], lastEvents: events, commandTrail: [], creationEvents: [] }) as never;
  const mount = new BoardCellDoorMount(scene);
  mount.observe(update(0, before), null);
  mount.observe(update(1, state), before);
  session.state = update(1, state) as never;
  mount.tick(
    16,
    () => false,
    () => {},
  );
  return mount;
}

describe("an open cell door under a targeting or search sheet", () => {
  const slot: Rect = { x: 500, y: 10, width: 420, height: 34 };

  it.each([
    ["a log line", slot],
    ["no log line", null],
  ])(
    "waits out of sight and comes back where it stood, with %s",
    async (_, line) => {
      const mount = await opening();
      mount.drawOver(view(line, []));
      const home = mount.debug();
      expect(home.door).not.toBeNull();
      expect(home.door).not.toEqual(line);
      mount.drawOver(view(line, [viewport]));
      expect(mount.debug()).toMatchObject({ door: null, waiting: home.waiting });
      expect(mount.stalled).toBe(true);
      mount.drawOver(view(line, []));
      expect(mount.debug()).toEqual(home);
    },
    60_000,
  );
});
