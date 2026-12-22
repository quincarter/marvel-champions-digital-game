/** A box in viewport pixels. */
export type Box = { x: number; y: number; width: number; height: number };

/** A control's box in the viewport. */
export const viewportBox = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

/** Scrolls the stop `key` of `stops` into view in its scroller, as a player's wheel or swipe would. */
export function revealStopIn(stops: readonly { readonly id: string; readonly element: Element }[], key: string): void {
  stops.find((stop) => stop.id === key)?.element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

/**
 * Dev-only hooks (never referenced by product code): the focus state and the stops' boxes the e2e specs read for a screen,
 * and the way a spec scrolls one of its stops into view (`reveal`, the old route's `ensureVisible`).
 */
export function installFocusHooks(
  sceneKey: string,
  probe: { focused(): string | null; routes(): { key: string; rect: Box }[]; reveal?(key: string): void },
): void {
  // A shipped build keeps no hook, whichever chunk this module lands in.
  if (!__MC_TEST_HOOKS__) return;
  const hooks = window as unknown as {
    __mcFocusState?: Record<string, () => { focus: string | null; ringShown: boolean }>;
    __mcFocusRoutes?: Record<string, () => { key: string; rect: Box }[]>;
    __mcFocusReveal?: Record<string, (key: string) => void>;
  };
  if (probe.reveal) hooks.__mcFocusReveal = { ...hooks.__mcFocusReveal, [sceneKey]: (key) => probe.reveal!(key) };
  hooks.__mcFocusState = {
    ...hooks.__mcFocusState,
    [sceneKey]: () => {
      const ring = document.querySelector<HTMLElement>(".mc-focus-ring");
      return { focus: probe.focused(), ringShown: ring !== null && ring.style.display !== "none" };
    },
  };
  hooks.__mcFocusRoutes = { ...hooks.__mcFocusRoutes, [sceneKey]: probe.routes };
}
