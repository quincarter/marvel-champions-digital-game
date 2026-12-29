/** Keyframes for the drawing of a motion: a value read off a list of [time, value] stops, straight between them. */
export type Stops = readonly (readonly [number, number])[];

export function stopsAt(at: number, stops: Stops): number {
  const first = stops[0]!;
  if (at <= first[0]) return first[1];
  for (let i = 1; i < stops.length; i++) {
    const [time, value] = stops[i]!;
    const [from, was] = stops[i - 1]!;
    if (at < time) return was + ((value - was) * (at - from)) / Math.max(1, time - from);
  }
  return stops.at(-1)![1];
}
