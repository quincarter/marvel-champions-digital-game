/** The wallet's count (#1682): whole units from `from` to `to`, `progress` (0 to 1) of the way there. */
export function countAt(from: number, to: number, progress: number): number {
  return Math.round(from + (to - from) * Math.min(1, Math.max(0, progress)));
}
