import type { FocusStop } from "../focus-route.js";

/**
 * Up and Down between Settings' bar and its tabs, and from the tabs to the page: they sit at different sides, so where they
 * are drawn does not say which one is next. Down from the search or Close is the open tab, Up from any tab is the search, and
 * Down is the page's first control. (Up from the page is the route's own `page.above`.)
 */
export function withTabSteps(
  order: readonly string[],
  stops: ReadonlyMap<string, FocusStop>,
  openTab: string,
  go: (key: string) => void,
): ReadonlyMap<string, FocusStop> {
  const first = order.find((key) => key.startsWith("row:"));
  if (first === undefined || !order.includes(openTab)) return stops;
  const steer =
    (to: { readonly up?: string; readonly down: string }): FocusStop["steer"] =>
    (direction) => {
      const key = direction === "up" || direction === "down" ? to[direction] : undefined;
      if (key !== undefined) go(key);
      return key !== undefined;
    };
  const steerOf = (key: string): FocusStop["steer"] =>
    key.startsWith("tab:")
      ? steer({ up: "search-toggle", down: first })
      : key === "search-toggle" || key === "back"
        ? steer({ down: openTab })
        : undefined;
  return new Map(
    order.map((key) => {
      const stop = stops.get(key)!;
      const steered = steerOf(key);
      return [key, steered ? { ...stop, steer: steered } : stop];
    }),
  );
}
