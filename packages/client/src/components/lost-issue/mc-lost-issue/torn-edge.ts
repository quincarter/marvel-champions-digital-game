/** The torn hole's outline in percent of its box: jagged on all four sides, no two teeth quite alike. */
const OUTLINE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 19 }, (_, i) => [(i / 18) * 100, (i % 2) * 2.4 + ((i * 37) % 5) / 3] as const),
  ...Array.from({ length: 12 }, (_, i) => [100 - ((i + 1) % 2) * 2, ((i + 1) / 12) * 100] as const),
  ...Array.from({ length: 18 }, (_, i) => 17 - i).map(
    (i) => [(i / 18) * 100, 100 - (i % 2) * 3 - ((i * 23) % 5) / 3] as const,
  ),
  ...Array.from({ length: 11 }, (_, i) => 11 - i).map((i) => [(i % 2) * 2, (i / 12) * 100] as const),
];

/** The outline drawn in to `open` (0 to 1) of its size about the middle, as a CSS polygon: every size has the same points. */
export function tornEdge(open: number): string {
  const at = (value: number): string => `${Number((50 + (value - 50) * open).toFixed(2))}%`;
  return `polygon(${OUTLINE.map(([x, y]) => `${at(x)} ${at(y)}`).join(", ")})`;
}
