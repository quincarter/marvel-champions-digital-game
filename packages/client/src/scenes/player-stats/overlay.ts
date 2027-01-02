/**
 * Your stats as an overlay over Settings or Pause (`PlayerStatsData.overlay`): the scene mounts the page itself in the panel
 * layer, as it always has, because there is no routed page to draw over the Board (or over a screen still on a scene host),
 * and the shell's page services answer only the outlet. So the overlay keeps its own focus route, the canvas card hover
 * popover and the canvas backdrop, and the scene under it loses its input until it closes. Every decision is the routed
 * page's (`PlayerStatsFlow`): Back closes the overlay instead of changing screen, and a record's "View game" is not offered.
 */
import Phaser from "phaser";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { renderNow } from "../../dom/dom-region.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import { scrollRegionBy } from "../../dom/scroll-region.controller.js";
import { hostOfScene } from "../../services/screen-host.js";
import { PlayerStatsState, PlayerStatsStore } from "../../shared/stores/player-stats.store.js";
import { onLoadedPacksChange } from "../../packs/pack-registry.js";
import { onSyncApplied } from "../../sync/sync-events.js";
import { watchSyncChip } from "../../sync/sync-chip-watch.js";
import { resetHoverCards, type HoverPreview } from "../../ui/card-hover-preview.js";
import { fadeScreenIn } from "../../ui/transitions.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { FocusRoute, type FocusStop } from "../focus-route.js";
import { SCENES } from "../keys.js";
import { StatsBackdrop } from "../player-stats-backdrop.js";
import { installStatsDebug } from "../player-stats-debug.js";
import { watchStatsArt } from "../player-stats-looks.js";
import { mountStatsPage, type StatsPage } from "../player-stats-mount.js";
import type { PlayerStatsData } from "../player-stats-state.js";
import { readStops } from "../player-stats-stops.js";
import { STATS_MORE_CHANGED } from "../../components/player-stats/shared/stats-events.types.js";
import { PlayerStatsFlow } from "./flow.js";
import { readStatsDecks } from "./deck-showcase.js";
import { readPlayerStats } from "./read.js";

export function openStatsOverlay(scene: Phaser.Scene, data: PlayerStatsData): void {
  let alive = true;
  const under = data.from ? scene.scene.get(data.from) : null;
  if (under) {
    under.input.enabled = false;
    if (under.input.keyboard) under.input.keyboard.enabled = false;
  }
  scene.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
  const backdrop = new StatsBackdrop(scene);
  const pictures = new PictureLeases();
  const store = new PlayerStatsStore(new PlayerStatsState(data));
  let page: StatsPage | null = null;
  let route: FocusRoute | null = null;
  let stops = new Map<string, FocusStop>();
  let hover: HoverPreview | null = null;
  /** Waits for the stops read after the next draw: true while the overlay is up. */
  let waiting: ((drawn: boolean) => void)[] = [];
  const sync = watchSyncChip(() => compose());
  const glyphs = new ControlGlyphs(scene, () => compose());
  const flow = new PlayerStatsFlow({
    host: hostOfScene(scene),
    store,
    focus: {
      focused: () => route?.focused ?? null,
      focusKey: (key) => route?.focusKey(key),
      has: (key) => stops.has(key),
    },
    afterDraw: () => (alive ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve(false)),
    alive: () => alive,
    read: readPlayerStats,
    decks: readStatsDecks,
    byKeys: () => {
      const mode = glyphs.snapshot?.state.mode;
      return mode === "keyboard" || mode === "pad";
    },
    page: () => page?.element ?? null,
    close: () => scene.scene.stop(),
    syncNow: () => sync.syncNow(),
  });

  let queued = false;
  /** Reads the page's stops a frame after it drew, once its parts (every child, the lists' rows) have too. */
  const queueStops = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (alive) void syncStops();
    });
  };
  const syncStops = async (): Promise<void> => {
    const mounted = page;
    if (!mounted || !route) return;
    const read = await readStops(mounted);
    if (!alive || mounted !== page) return;
    stops = read;
    route.set([...read.keys()], read);
    hover?.onDraw();
    for (const settle of waiting.splice(0)) settle(true);
  };

  /** Sets the page from the saves and the choices, at once, as the scene always did. */
  const compose = (): void => {
    const mounted = page;
    if (!alive || !mounted) return;
    const { width, height } = scene.scale.gameSize;
    glyphs.reset();
    resetHoverCards(scene);
    const build = flow.build({ width, height }, { leases: pictures, glyphs, sync: sync.chip() });
    glyphs.settled();
    mounted.region.setRect({ x: 0, y: 0, width, height });
    mounted.element.mode = build.mode;
    mounted.element.model = build.model;
    renderNow(mounted.element);
    pictures.end();
    hover?.onDraw();
    queueStops();
  };
  const offStore = store.onChanged(compose);

  resetHoverCards(scene);
  // Pictures arrive after the first draw, and older games being filled in (#529) move the Overview's note.
  const offArt = watchStatsArt(scene, { redraw: compose, reload: () => void flow.load() });
  // A sync that brings in games from another device counts them at once.
  offArt.push(onSyncApplied(() => void flow.load()));
  offArt.push(onLoadedPacksChange(() => void flow.load()));
  const mounted = mountStatsPage(scene, {
    overlay: under !== null,
    pictures,
    heard: (detail) => flow.heard(detail),
    rendered: queueStops,
    focused: (key) => route?.focusKey(key),
  });
  page = mounted.page;
  hover = mounted.hover;
  // A "Show more" popup opened or closed (#1135): the flow builds only that strip's list and moves the ring.
  mounted.page.element.addEventListener(STATS_MORE_CHANGED, (event) => {
    const { id, previous } = (event as CustomEvent<{ id: string | null; previous: string | null }>).detail;
    flow.moreChanged(id, previous);
  });
  // A hold on a card picture: its Inspect sheet (the same launch the scene made).
  mounted.cards.onInspect = (cardId, face) => flow.inspectHeld(cardId, face);
  route = new FocusRoute(scene, {
    ring: domFocusRing,
    onCancel: () => flow.back(),
    onTab: (direction) => flow.stepTab(direction),
    onTrigger: (trigger) => flow.trigger(trigger),
    onPage: (direction) => flow.pageFocus(direction),
    onHomeEnd: (edge) => flow.focusEdge(edge),
    onScroll: (dx, dy) => {
      const element = page?.element;
      const popup = element?.moreScroller;
      if (popup) return scrollRegionBy(popup, { top: dy });
      element?.grid?.scroller?.scrollBy({ left: dx, top: dy });
      const column = element?.list?.scroller;
      if (column) scrollRegionBy(column, { top: dy });
    },
    // X (G / H): to the filter chips (on Everyone, which has none, to the You / Everyone chips).
    onToggle: () => flow.focusFilters(),
    // View on a pad (a plain press) and Shift+B / Shift+N on a keyboard: the other side of the You / Everyone switch.
    onLog: () => flow.toggleSource(),
    blocked: () => scene.scene.isActive(SCENES.inspect),
    // The grid's chips and its cursor can sit far apart across the screen: an arrow still goes from one to the other.
    reachAcross: () => (page?.element.grid ?? null) !== null,
  });
  const onResize = (): void => {
    backdrop.draw(() => alive && onResize());
    compose();
  };
  scene.scale.on("resize", onResize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    alive = false;
    for (const settle of waiting.splice(0)) settle(false);
    offStore();
    pictures.dispose();
    for (const off of offArt) off();
    sync.stop();
    glyphs.dispose();
    hover?.destroy();
    hover = null;
    mounted.cards.destroy();
    mounted.unbind();
    scene.scale.off("resize", onResize);
    page = null;
    if (under) {
      under.input.enabled = true;
      if (under.input.keyboard) under.input.keyboard.enabled = true;
    }
  });
  if (__MC_TEST_HOOKS__)
    installStatsDebug({
      page: () => page?.element ?? null,
      hoverShown: () => hover?.shownKey ?? null,
      hoverRect: () => hover?.shownRect ?? null,
      boxOf: (element) => page?.region.rectOf(element) ?? { x: 0, y: 0, width: 0, height: 0 },
      backdrop: () => backdrop.drawn,
    });
  backdrop.draw(() => alive && onResize());
  compose();
  if (!under) fadeScreenIn(scene);
  void flow.load();
}
