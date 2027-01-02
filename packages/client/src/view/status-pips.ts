/** A lettered status pip's width: square for one character, wider for two ("\u25bc1", "S2"). */
const PIP_ONE = 16;
const PIP_TWO = 26;
/** The narrowest each can be and still be read: 2px of edge on both sides, and its letters not much shrunk. */
const PIP_ONE_MIN = 10;
const PIP_TWO_MIN = 14;

export interface PipSpan {
  /** From the row's left edge. */
  readonly x: number;
  readonly width: number;
}

/** A row's pips, and a last one for how many more there are ("+2") where they do not all fit. */
export interface PipRow {
  /** For the first labels, in order: all of them unless `more` counts the rest. */
  readonly spans: readonly PipSpan[];
  readonly more: (PipSpan & { readonly count: number }) | null;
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

const readable = (labels: readonly string[], spans: readonly PipSpan[]): boolean =>
  spans.every(({ width }, index) => width >= (labels[index]!.length > 1 ? PIP_TWO_MIN : PIP_ONE_MIN));

/** `pipSpans`, but rather than narrow a pip past reading, the last ones give way to one that counts them. */
export function pipRow(labels: readonly string[], gap: number, room: number): PipRow {
  const all = pipSpans(labels, gap, room);
  if (readable(labels, all)) return { spans: all, more: null };
  for (let shown = labels.length - 1; ; shown--) {
    const count = labels.length - shown;
    const row = [...labels.slice(0, shown), `+${count}`];
    const spans = pipSpans(row, gap, room);
    if (shown === 0 || readable(row, spans)) return { spans: spans.slice(0, shown), more: { ...spans[shown]!, count } };
  }
}
