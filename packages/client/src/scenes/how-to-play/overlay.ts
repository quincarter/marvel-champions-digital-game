/**
 * How to play launched over the Board (`HowToPlayData.overlay`): the round debrief's "Replay a lesson" opens the hub over
 * the game, which stays up under it, as it always has. A launch commits no route (`router/scene-bridge.ts`), and over the
 * table there is no routed page to draw, so the scene mounts the page in the panel layer itself, with its own focus route,
 * as the hub did before it was a routed page, and the same dev e2e hooks (the route's `__mcFocusState` / `__mcFocusRoutes`,
 * and `__mcHowToPlayDebug`). Every decision is the routed page's (`HowToPlayFlow`).
 *
 * Leaving the hub for a screen (Back to the Title, a lesson's pre-game screen, an aspect, a box page) leaves the game under
 * it too: a routed screen with the Board still running under it would be held inert by it. A lesson's game restarts the
 * Board, as before.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/how-to-play/mc-how-to-play-page/mc-how-to-play-page.js";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement } from "../../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../../dom/element-stops.js";
import { settleElements } from "../../dom/element-settle.js";
import { onGuidePrefsChange } from "../../guide/guide-store.js";
import { onLanguageChange } from "../../language-change.js";
import { hostOfScene, type ScreenHost } from "../../services/screen-host.js";
import { HowToPlayStore } from "../../shared/stores/how-to-play.store.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn } from "../../ui/transitions.js";
import { howToPlayFocusOrder } from "../../view/how-to-play-model.js";
import { publishHowToPlayDebug } from "../../views/how-to-play/mc-how-to-play-route/how-to-play-debug.js";
import { FocusRoute } from "../focus-route.js";
import { SCENES } from "../keys.js";
import { HowToPlayFlow } from "./flow.js";

/** The hub's host over the game: a screen it leaves for takes the game's place, except the Board itself (a lesson). */
export function overlayHost(scene: Phaser.Scene, base: ScreenHost = hostOfScene(scene)): ScreenHost {
  return {
    ...base,
    leave: (key, data) => {
      if (key !== SCENES.board)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          if (base.isActive(SCENES.board) || scene.scene.isPaused(SCENES.board)) scene.scene.stop(SCENES.board);
        });
      base.leave(key, data);
    },
  };
}

/**
 * A stop re-read after the page settles, latest wins: a re-read asked for while an earlier one is still settling (the
 * state changed again mid-settle) replaces it, rather than being dropped and leaving the stops of the older draw.
 */
export function latestSettled(settle: (current: () => boolean) => Promise<boolean>, apply: () => void): () => void {
  let turn = 0;
  return () => {
    const mine = ++turn;
    const current = (): boolean => mine === turn;
    void settle(current).then((settled) => {
      if (settled && current()) apply();
    });
  };
}

/** The ink band behind the bar (the dark mode tab's hole in the panel shows it), as the hub always drew it. */
const BAR_HEIGHT = 64;

export function openHowToPlayOverlay(scene: Phaser.Scene): void {
  let alive = true;
  scene.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
  const { width, height } = scene.scale.gameSize;
  const band = scene.add.rectangle(0, 0, width, BAR_HEIGHT, surface.ink.hex).setOrigin(0, 0);
  const mounted = mountElement(scene, "mc-how-to-play-page", { x: 0, y: 0, width, height });
  const page = mounted.element;
  let route: FocusRoute | null = null;
  const store = new (class extends HowToPlayStore {
    override changed(): void {
      super.changed();
      compose();
    }
  })();
  const flow = new HowToPlayFlow({ host: overlayHost(scene), store });
  const glyphs = new ControlGlyphs(scene, () => compose());

  const syncStops = latestSettled(
    (current) => settleElements(page, () => alive && current()),
    () => {
      const modules = store.st.modules;
      if (!alive || !route || !modules) return;
      const stops = focusStopsOf(page, (target) => mounted.region.rectOf(target));
      route.set(howToPlayFocusOrder(modules), stops);
      if (__MC_TEST_HOOKS__)
        publishHowToPlayDebug({
          modules,
          scroller: () => page.scroller,
          size: () => scene.scale.gameSize,
          elementOf: (key) => stops.get(key)?.element ?? null,
        });
    },
  );
  /** Sets the page from the guide prefs and the state, at the screen's size. */
  const compose = (): void => {
    if (!alive) return;
    const size = scene.scale.gameSize;
    glyphs.reset();
    const build = flow.build({ width: size.width, height: size.height }, glyphs);
    glyphs.settled();
    band.setSize(size.width, BAR_HEIGHT);
    mounted.region.setRect({ x: 0, y: 0, width: size.width, height: size.height });
    page.mode = build.mode;
    page.model = build.model;
    syncStops();
  };

  page.addEventListener("mc-learn", (event) => flow.heard(event.detail));
  const unbind = bindStopFocus(page, (key) => route?.focusKey(key));
  route = new FocusRoute(scene, {
    ring: domFocusRing,
    // The Rules reference opens over this hub and owns Escape and the pad until it has closed.
    blocked: () => scene.scene.isActive(SCENES.rules),
    onCancel: () => flow.leave(),
    // Start is "forward": it presses Continue learning, the hub's one primary action.
    primary: () => "continue-learning",
    onScroll: (_dx, dy) => page.scroller?.scrollBy({ top: dy }),
    onPage: (direction) => page.scroller?.scrollBy({ top: direction * scene.scale.gameSize.height * 0.7 }),
  });
  const offPrefs = onGuidePrefsChange(compose);
  const offLanguage = onLanguageChange(compose);
  scene.scale.on("resize", compose);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    alive = false;
    scene.scale.off("resize", compose);
    offPrefs();
    offLanguage();
    unbind();
    glyphs.dispose();
  });
  compose();
  fadeScreenIn(scene);
}
