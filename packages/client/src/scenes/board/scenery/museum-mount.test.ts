import type Phaser from "phaser";
import type { GameEvent, GameState, ZoneId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { LocalEngineHost } from "../../../engine/local-host.js";
import { SessionStore, type SessionState } from "../../../store/session-store.js";
import type { Rect } from "../../../view/layout.js";
import { BoardMuseumMount } from "./museum-mount.js";
import type { SceneryOverView } from "./table-scenery.js";

// The case draws with Phaser and reads the app's session: both are stood in for, and only where it stands is read.
const session = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock("../../../session.js", () => ({
  appSession: () => ({ store: { state: session.state }, settings: { reducedMotion: true } }),
}));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => ({ request: () => null }), drawArt: () => null }));
vi.mock("../../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => {} }));
vi.mock("../../../ui/exhibit-case.js", () => ({
  PLAQUE_HEIGHT: 40,
  drawPlaque: () => ({ setAlpha: () => {} }),
  drawExhibitCase: () => ({ setPosition: () => {}, active: true }),
}));
vi.mock("../selection.js", () => ({ focusKey: () => "pile" }));
vi.mock("../story-mount.js", () => ({ gameKeyOf: () => "museum" }));

/** A game object that takes any call and hands itself back. */
const drawn = (): unknown => {
  const object: unknown = new Proxy({}, { get: () => () => object });
  return object;
};
const time = { now: 100, delayedCall: () => {} };
const scene = { add: { graphics: drawn, text: drawn }, time } as unknown as Phaser.Scene;

const viewport: Rect = { x: 0, y: 0, width: 1440, height: 900 };
const view = (reserved: readonly Rect[], taken: readonly Rect[] = []): SceneryOverView => ({
  viewport,
  slot: null,
  focusRects: new Map(),
  taken: () => taken,
  visible: true,
  redraw: () => {},
  seat: null,
  ground: () => ({ panels: [], reserved, scrollY: 0, sliding: false, tab: null }),
});

/** A card has just come back out of The Collection, on a table that shows it. */
async function returning(): Promise<BoardMuseumMount> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "infiltrate-the-museum",
    difficulty: "standard",
    players: [{ starterDeckId: "groot-protection" }],
    seed: 2026,
  });
  for (let step = 0; step < 8 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const game: GameState = store.state.game!;
  const card = game.scenarioAreas!["The Collection"]![0]!;
  const out = {
    type: "cardMoved",
    instanceId: card,
    cardId: "x",
    from: { kind: "scenarioArea", name: "The Collection" } as ZoneId,
    to: { kind: "encounterDiscard" } as ZoneId,
  } as GameEvent;
  const update = (version: number, lastEvents: GameEvent[]): SessionState =>
    ({ ...store.state, version, lastEvents, resumedHistory: [] }) as SessionState;
  const mount = new BoardMuseumMount(scene, false);
  session.state = update(1, []) as never;
  mount.observe(update(1, []), null);
  session.state = update(2, [out]) as never;
  mount.observe(update(2, [out]), game);
  return mount;
}

describe("a card returning from The Collection", () => {
  it("is not drawn over a sheet, and moves once something comes to stand where it was", async () => {
    const mount = await returning();
    mount.drawOver(view([viewport]));
    expect(mount.keepClear).toBeNull();
    mount.drawOver(view([]));
    const home = mount.keepClear!;
    expect(home).not.toBeNull();
    mount.drawOver(view([viewport]));
    expect(mount.keepClear).toBeNull();
    // Longer than the card's whole way home: it is still to be seen only because the sheet held it.
    time.now += 2000;
    mount.drawOver(view([]));
    expect(mount.keepClear).toEqual(home);
    mount.drawOver(view([home]));
    const moved = mount.keepClear!;
    expect(moved.x < home.x + home.width && home.x < moved.x + moved.width && moved.y < home.y + home.height).toBe(
      false,
    );
  }, 60_000);
});
