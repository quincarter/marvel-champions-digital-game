/** What a run of frames felt like, from the times between them (the performance test, `scenes/performance-test.ts`). */
export interface FrameTimes {
  readonly fps: number;
  /** 95 frames in 100 came at least this soon, in ms. */
  readonly p95: number;
  /** The longest wait for a frame, in ms. */
  readonly worst: number;
}

export function frameTimesOf(gaps: readonly number[]): FrameTimes {
  if (gaps.length === 0) return { fps: 0, p95: 0, worst: 0 };
  const sorted = [...gaps].sort((a, b) => a - b);
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  return {
    fps: Math.round((1000 * gaps.length) / total),
    p95: Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!),
    worst: Math.round(sorted.at(-1)!),
  };
}

/** The middle one, so that a single slow rebuild does not stand for all of them. */
export function medianOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? 0 : Math.round(sorted[Math.floor(sorted.length / 2)]!);
}
