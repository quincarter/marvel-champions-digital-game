/** A box in viewport pixels. */
export type Box = { x: number; y: number; width: number; height: number };

/** A control's box in the viewport. */
export const viewportBox = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

/** Dev-only hooks (never referenced by product code): the focus state and the stops' boxes the e2e specs read for a screen. */
export function installFocusHooks(
  sceneKey: string,
  probe: { focused(): string | null; routes(): { key: string; rect: Box }[] },
): void {
  const hooks = window as unknown as {
    __mcFocusState?: Record<string, () => { focus: string | null; ringShown: boolean }>;
    __mcFocusRoutes?: Record<string, () => { key: string; rect: Box }[]>;
  };
  hooks.__mcFocusState = {
    ...hooks.__mcFocusState,
    [sceneKey]: () => {
      const ring = document.querySelector<HTMLElement>(".mc-focus-ring");
      return { focus: probe.focused(), ringShown: ring !== null && ring.style.display !== "none" };
    },
  };
  hooks.__mcFocusRoutes = { ...hooks.__mcFocusRoutes, [sceneKey]: probe.routes };
}
