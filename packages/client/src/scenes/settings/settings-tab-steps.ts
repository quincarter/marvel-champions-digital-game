import type { FocusStop } from "../focus-route.js";

/**
 * Up and Down between Settings' bar, its tabs and the page, whose controls sit at different sides, so where they are drawn
 * does not say which one is next: Up from any tab is the search, Down is the page's first control, and Up from that control's
 * line is the open tab. The other stops, and every other step, are as they were.
 */
export function withTabSteps(
  order: readonly string[],
  stops: ReadonlyMap<string, FocusStop>,
  openTab: string,
  go: (key: string) => void,
): ReadonlyMap<string, FocusStop> {
  const first = order.find((key) => key.startsWith("row:"));
  if (first === undefined || !order.includes(openTab)) return stops;
  const rectOf = (key: string) => {
    const rect = stops.get(key)!.rect;
    return typeof rect === "function" ? rect() : rect;
  };
  // A choice's options are `row:<id>:<value>`, all on the first control's row.
  const firstRow = first.split(":").slice(0, 2).join(":");
  const steerOf = (key: string): FocusStop["steer"] => {
    if (key.startsWith("tab:"))
      return (direction) => {
        if (direction !== "up" && direction !== "down") return false;
        go(direction === "up" ? "search-toggle" : first);
        return true;
      };
    if (key !== firstRow && !key.startsWith(`${firstRow}:`)) return undefined;
    return (direction) => {
      const top = rectOf(first);
      // Options that wrap onto a second line have the line above them for Up.
      if (direction !== "up" || rectOf(key).y >= top.y + top.height) return false;
      go(openTab);
      return true;
    };
  };
  return new Map(
    order.map((key) => {
      const stop = stops.get(key)!;
      const steer = steerOf(key);
      return [key, steer ? { ...stop, steer } : stop];
    }),
  );
}
