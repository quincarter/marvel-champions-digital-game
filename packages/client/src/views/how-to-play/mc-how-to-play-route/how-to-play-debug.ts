/**
 * Dev e2e hook (never referenced by product code): `window.__mcHowToPlayDebug`, each hub row's box on screen right now and
 * the body's viewport. Published by the routed hub (`McHowToPlayRoute`) and by the hub over the Board
 * (`scenes/how-to-play/overlay.ts`), so a spec reads the hub the same way wherever it is up.
 */
import { viewportBox, type Box } from "../../../services/focus/focus-hooks.js";
import type { HowToPlayModules } from "../../../view/how-to-play-model.js";

export interface HowToPlayDebugSource {
  readonly modules: HowToPlayModules;
  /** The body's native scroller, when drawn. */
  scroller(): HTMLElement | null | undefined;
  /** The hub's size, the viewport when there is no scroller yet. */
  size(): { width: number; height: number };
  /** The element of the stop `key`, or null when it is not a stop right now. */
  elementOf(key: string): Element | null;
}

export function publishHowToPlayDebug(source: HowToPlayDebugSource): void {
  const { modules } = source;
  const boxOf = (key: string): Box => {
    const element = source.elementOf(key);
    return element ? viewportBox(element) : { x: 0, y: 0, width: 0, height: 0 };
  };
  (window as unknown as { __mcHowToPlayDebug?: unknown }).__mcHowToPlayDebug = {
    viewport: () => {
      const scroller = source.scroller();
      return scroller ? viewportBox(scroller) : { x: 0, y: 0, ...source.size() };
    },
    lessons: () => modules.lessons.map((l) => ({ id: l.id, ...boxOf(`lesson:${l.id}`) })),
    aspects: () => modules.aspects.map((a) => ({ id: a.aspect, ...boxOf(`aspect:${a.aspect}`) })),
    reference: () => boxOf("reference"),
    boxes: () => modules.boxes.map((bx) => ({ id: bx.id, title: bx.title, ...boxOf(`box:${bx.id}`) })),
  };
}
