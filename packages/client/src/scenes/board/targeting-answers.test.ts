/**
 * Preview answers arriving must not move a target question: the tiles keep their places and height, so the panel's
 * scroll and the focused tile (kept by card) stay where the player had them.
 */
import { afterEach, expect, test, vi } from "vitest";
import { preview } from "@mc/engine";
import { POOL_DEPS } from "../../content/pool.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { startStatusAttackGame } from "../../store/dev-status-target-game.js";
import { SessionStore } from "../../store/session-store.js";
import { setPreviewSource } from "../../view/previews.js";
import { targetingLayout } from "../../view/targeting-layout.js";
import { targetingPanelOf, type TargetingPanel } from "../../view/targeting-panel.js";
import { TargetingScrollState } from "./targeting-panel.js";

// The panel's scroll state is under test, not its drawing.
vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../ui/widgets.js", () => ({}));
vi.mock("../../ui/scroll-region.js", () => ({}));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { version: 1 } } }) }));
afterEach(() => setPreviewSource());

/** As the panel measures a tile: one line of 18 px for each line said or held. */
const textOf = (panel: TargetingPanel) => ({
  textHeight: Math.max(...panel.options.map((option) => (option.lines.length + (option.pendingLines ?? 0)) * 18)),
  confirmReserve: 24,
});

test("the tiles, their scroll and the focused target stay put when the answers arrive", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await startStatusAttackGame(store);
  const game = store.state.game!;
  const turn = store.state.legal!.actions;
  const hero = game.players[0]!.identity.instanceId;
  const attack =
    turn.kind === "turn"
      ? turn.legal.find((entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === hero)!
      : undefined;
  const example = attack!.example;
  if (example.type !== "basicAttack") throw new Error("expected a basic attack");
  const panel = () =>
    targetingPanelOf(
      game,
      attack!,
      { label: "Attack", name: "Spider-Man", instanceId: hero },
      (target) => ({ ...example, targetInstanceId: target }),
      POOL_DEPS,
    );
  // A short phone panel, so the tiles outrun it and scroll.
  const viewport = { x: 0, y: 0, width: 375, height: 260 };
  const scrollState = new TargetingScrollState();
  const draw = (shown: TargetingPanel) =>
    targetingLayout(viewport, shown.options.length, scrollState.room(shown, textOf(shown)));

  setPreviewSource(() => null);
  const pending = panel();
  const before = draw(pending);
  const last = before.tiles.length - 1;
  scrollState.scroll.scrollIntoView(before.lineOf[last]!, before.lineHeights, viewport.height);
  const offset = scrollState.scroll.offsetPx;
  expect(offset).toBeGreaterThan(0);

  setPreviewSource(preview);
  const known = panel();
  const after = draw(known);
  scrollState.scroll.clamp(after.lineHeights, viewport.height);
  expect(known.options.map((option) => option.instanceId)).toEqual(pending.options.map((option) => option.instanceId));
  expect(after.tiles).toEqual(before.tiles);
  expect(scrollState.scroll.offsetPx).toBe(offset);
}, 120_000);
