/**
 * Where everything between the glass and the game's picture measures, for the issue report's Layout lines (#1112).
 * On an iPhone the bottom of the screen stayed cut off at launch until the player changed the render resolution, and
 * no simulator shows it. One snapshot is kept from the first screen, and one is taken as the report is made, so a
 * report from a cold launch and one after changing the resolution say which size was wrong.
 */
import type Phaser from "phaser";
import { realDrawingBufferSize } from "../ui/render-scale.js";

type Size = { readonly width: number; readonly height: number };
type Box = { readonly top: number; readonly bottom: number; readonly width: number; readonly height: number };

export interface LayoutSnapshot {
  readonly inner: Size;
  readonly clientHeight: number;
  readonly screen: Size;
  readonly visual: {
    readonly width: number;
    readonly height: number;
    readonly offsetTop: number;
    readonly scale: number;
  } | null;
  /** The safe-area insets: top, right, bottom, left. */
  readonly safeArea: readonly [number, number, number, number] | null;
  readonly game: Box | null;
  readonly gameStyle: string;
  readonly canvas: Box | null;
  readonly canvasStyle: (Size & { readonly cssWidth: string; readonly cssHeight: string }) | null;
  readonly gameSize: Size | null;
  readonly parentSize: Size | null;
  readonly displaySize: Size | null;
  readonly renderer: Size | null;
  readonly buffer: Size | null;
  readonly uiLayer: Box | null;
  readonly scrollTop: number;
  readonly viewportMeta: string;
}

const round = (value: number): number => Math.round(value * 100) / 100;
const size = (s: Size | null): string => (s === null ? "?" : `${round(s.width)}x${round(s.height)}`);
const box = (b: Box | null): string =>
  b === null ? "?" : `${round(b.width)}x${round(b.height)} top ${round(b.top)} bottom ${round(b.bottom)}`;

/** One snapshot as a single report line. */
export function formatLayoutSnapshot(s: LayoutSnapshot): string {
  const visual = s.visual
    ? `${round(s.visual.width)}x${round(s.visual.height)} offsetTop ${round(s.visual.offsetTop)} scale ${round(s.visual.scale)}`
    : "?";
  const canvasStyle = s.canvasStyle
    ? `${s.canvasStyle.width}x${s.canvasStyle.height} buffer attrs, style ${s.canvasStyle.cssWidth || "-"}/${s.canvasStyle.cssHeight || "-"}`
    : "?";
  return [
    `inner ${size(s.inner)}, clientHeight ${round(s.clientHeight)}, screen ${size(s.screen)}`,
    `visual ${visual}`,
    `safe area ${s.safeArea ? s.safeArea.map(round).join("/") : "?"}`,
    `#game ${box(s.game)} style "${s.gameStyle}"`,
    `canvas ${box(s.canvas)} (${canvasStyle})`,
    `gameSize ${size(s.gameSize)}, parentSize ${size(s.parentSize)}, displaySize ${size(s.displaySize)}`,
    `renderer ${size(s.renderer)}, buffer ${size(s.buffer)}`,
    `ui layer ${box(s.uiLayer)}`,
    `scrollTop ${round(s.scrollTop)}`,
    `meta "${s.viewportMeta}"`,
  ].join("; ");
}

function boxOf(element: Element | null | undefined): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
}

/** The safe-area insets as the page resolves them, through a hidden probe padded by `env(safe-area-inset-*)`. */
function safeAreaOf(doc: Document): LayoutSnapshot["safeArea"] {
  const probe = doc.createElement("div");
  probe.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;" +
    "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  doc.body.appendChild(probe);
  const style = getComputedStyle(probe);
  const insets = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(
    (value) => Number.parseFloat(value) || 0,
  );
  probe.remove();
  return [insets[0]!, insets[1]!, insets[2]!, insets[3]!];
}

const sizeOf = (s: { width: number; height: number } | undefined | null): Size | null =>
  s ? { width: s.width, height: s.height } : null;

/** Measures the page and the game now. Never throws: a part that can't be read reads as "?". */
export function takeLayoutSnapshot(game: Phaser.Game | null, doc: Document = document): LayoutSnapshot | null {
  try {
    const view = doc.defaultView ?? window;
    const gameBox = doc.getElementById("game");
    const canvas = game?.canvas ?? gameBox?.querySelector("canvas") ?? null;
    const visual = view.visualViewport;
    let safeArea: LayoutSnapshot["safeArea"] = null;
    try {
      safeArea = safeAreaOf(doc);
    } catch {
      safeArea = null;
    }
    return {
      inner: { width: view.innerWidth, height: view.innerHeight },
      clientHeight: doc.documentElement.clientHeight,
      screen: { width: view.screen.width, height: view.screen.height },
      visual: visual
        ? { width: visual.width, height: visual.height, offsetTop: visual.offsetTop, scale: visual.scale }
        : null,
      safeArea,
      game: boxOf(gameBox),
      gameStyle: gameBox?.getAttribute("style") ?? "",
      canvas: boxOf(canvas),
      canvasStyle: canvas
        ? { width: canvas.width, height: canvas.height, cssWidth: canvas.style.width, cssHeight: canvas.style.height }
        : null,
      gameSize: sizeOf(game?.scale.gameSize),
      parentSize: sizeOf(game?.scale.parentSize),
      displaySize: sizeOf(game?.scale.displaySize),
      renderer: sizeOf(game?.renderer as { width: number; height: number } | undefined),
      buffer: realDrawingBufferSize(),
      uiLayer: boxOf(doc.getElementById("mc-ui")),
      scrollTop: doc.scrollingElement?.scrollTop ?? 0,
      viewportMeta: doc.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.content ?? "",
    };
  } catch {
    return null;
  }
}

let firstScreen: LayoutSnapshot | null = null;

/** Keeps the snapshot taken as the first screen shows. */
export function recordFirstScreenLayout(game: Phaser.Game): void {
  firstScreen = takeLayoutSnapshot(game);
}

/** The report's Layout lines: the first screen's snapshot, and one taken now. */
export function layoutLinesOf(game: Phaser.Game): readonly string[] {
  const now = takeLayoutSnapshot(game);
  return [
    ...(firstScreen ? [`first screen: ${formatLayoutSnapshot(firstScreen)}`] : []),
    ...(now ? [`now: ${formatLayoutSnapshot(now)}`] : []),
  ];
}
