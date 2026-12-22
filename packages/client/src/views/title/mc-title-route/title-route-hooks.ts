/**
 * What the Title page publishes outside itself: the chrome slots the top-bar pop-ups anchor to, and the dev-only e2e hooks.
 */
import { layoutBoxOf } from "../../../dom/scroll-geometry.js";
import { SCENES } from "../../../scenes/keys.js";
import type { TitleStore } from "../../../shared/stores/title.store.js";
import { setMusicSlot } from "../../../ui/music-slot.js";
import { setReportSlot } from "../../../ui/report-slot.js";
import { musicSlotBeside } from "../../../view/music-player.js";
import { CHROME_MUSIC_STOP, CHROME_REPORT_STOP, type TitleStops } from "./title-route-focus.js";

type Box = { x: number; y: number; width: number; height: number };

/**
 * A box in screen pixels as game coordinates, the canvas's layout pixels: the chrome buttons are drawn from them in the
 * panel layer, which is scaled with the canvas. Before the layer exists, from `#game` and the couch factor on the root.
 */
function gameBox(box: Box): Box {
  const layer = document.getElementById("mc-ui");
  if (layer) return layoutBoxOf(box, layer);
  const game = document.getElementById("game")?.getBoundingClientRect();
  if (!game) return box;
  const factor = Number(document.documentElement.style.getPropertyValue("--mc-couch")) || 1;
  return {
    x: (box.x - game.left) / factor,
    y: (box.y - game.top) / factor,
    width: box.width / factor,
    height: box.height / factor,
  };
}

/** The Report and music slots are where the page drew those buttons, in game coordinates; language and theme follow. */
export function publishChromeSlots(stops: TitleStops | null): void {
  const slot = (id: string): Box | null => {
    const box = stops?.box(id) ?? null;
    return box && gameBox(box);
  };
  const report = slot(CHROME_REPORT_STOP);
  const music = slot(CHROME_MUSIC_STOP);
  setReportSlot(SCENES.title, report);
  setMusicSlot(SCENES.title, music ?? (report ? musicSlotBeside(report) : null));
}

/**
 * Each stop's box as the ring draws it: the notice bar's inset by its ring inset, so its box stays on screen (what the old
 * route reported for it).
 */
export function titleRouteRects(stops: TitleStops | null): { key: string; rect: Box }[] {
  if (!stops) return [];
  return stops.stops.flatMap((stop) => {
    const box = stops.box(stop.id);
    if (!box) return [];
    const by = stop.inset ?? 0;
    const rect =
      by === 0 ? box : { x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 };
    return [{ key: stop.id, rect }];
  });
}

export interface TitleRouteProbe {
  focused(): string | null;
  stops(): TitleStops | null;
}

export interface TitleRouteDemo {
  status(text: string): void;
  problem(text: string): void;
  redraw(): void;
}

/** Dev-only hooks (never referenced by product code): the focus state the e2e specs read, and the visual-QA demo. */
export function installTitleRouteHooks(probe: TitleRouteProbe, feeds: TitleStore, demo: TitleRouteDemo): void {
  const hooks = window as unknown as {
    __mcFocusState?: Record<string, () => { focus: string | null; ringShown: boolean }>;
    __mcFocusRoutes?: Record<string, () => { key: string; rect: Box }[]>;
    __mcFocusReveal?: Record<string, (key: string) => void>;
  };
  hooks.__mcFocusState = {
    ...hooks.__mcFocusState,
    [SCENES.title]: () => {
      const ring = document.querySelector<HTMLElement>(".mc-focus-ring");
      return { focus: probe.focused(), ringShown: ring !== null && ring.style.display !== "none" };
    },
  };
  hooks.__mcFocusRoutes = {
    ...hooks.__mcFocusRoutes,
    [SCENES.title]: () => titleRouteRects(probe.stops()),
  };
  // A stop scrolled into view in the page's scroller, as a player's wheel or swipe would (the old route's `ensureVisible`).
  hooks.__mcFocusReveal = {
    ...hooks.__mcFocusReveal,
    [SCENES.title]: (key) =>
      probe
        .stops()
        ?.stops.find((stop) => stop.id === key)
        ?.element.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
  };
  void import("../../../scenes/title-demo.js").then(({ installTitleDemo }) =>
    installTitleDemo(feeds, demo.status, demo.problem, demo.redraw),
  );
}
