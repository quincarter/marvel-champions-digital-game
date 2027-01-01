/** A lettered status pip's width: square for one character, wider for two ("\u25bc1", "S2"). */
const PIP_ONE = 16;
const PIP_TWO = 22;

export interface PipSpan {
  /** From the row's left edge. */
  readonly x: number;
  readonly width: number;
}

/** Pips for `labels` side by side, `gap` apart, narrowed alike where they would not fit in `room`. */
export function pipSpans(labels: readonly string[], gap: number, room = Infinity): readonly PipSpan[] {
  const wanted = labels.map((label) => (label.length > 1 ? PIP_TWO : PIP_ONE));
  const total = wanted.reduce((sum, width) => sum + width, 0);
  const scale = Math.min(1, (room - gap * (labels.length - 1)) / total);
  let x = 0;
  return wanted.map((width) => {
    const span = { x, width: Math.floor(width * scale) };
    x += span.width + gap;
    return span;
  });
}
