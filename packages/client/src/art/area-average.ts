/**
 * Shrinks a square of pixels so that every pixel of the copy is the average of all the ones it covers.
 *
 * The browser's own `drawImage` is not the same everywhere: WebKitGTK (the Linux app) sharpens on every step down with
 * `imageSmoothingQuality = "high"`, which turned fine line art into speckle at the size of a Team-Up ring, and one
 * large step down skips pixels in Chrome too. Plain arithmetic looks the same on every platform.
 */
export function averagedSquare(from: Uint8ClampedArray, side: number, size: number): Uint8ClampedArray<ArrayBuffer> {
  const weights = coverage(side, size);
  // Across, then down. Colors are weighted by alpha, so a clear pixel's color never bleeds into its neighbors.
  const rows = new Float32Array(size * side * 4);
  for (let y = 0; y < side; y += 1)
    for (let x = 0; x < size; x += 1) {
      const { first, shares } = weights[x]!;
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let i = 0; i < shares.length; i += 1) {
        const at = (y * side + first + i) * 4;
        const share = shares[i]! * from[at + 3]!;
        red += from[at]! * share;
        green += from[at + 1]! * share;
        blue += from[at + 2]! * share;
        alpha += share;
      }
      rows.set([red, green, blue, alpha], (y * size + x) * 4);
    }
  const to = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const { first, shares } = weights[y]!;
    for (let x = 0; x < size; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let i = 0; i < shares.length; i += 1) {
        const at = ((first + i) * size + x) * 4;
        const share = shares[i]!;
        red += rows[at]! * share;
        green += rows[at + 1]! * share;
        blue += rows[at + 2]! * share;
        alpha += rows[at + 3]! * share;
      }
      if (alpha === 0) continue;
      to.set([red / alpha, green / alpha, blue / alpha, alpha], (y * size + x) * 4);
    }
  }
  return to;
}

/** For each pixel of the copy: the first pixel it covers, and how much of the copy's pixel each one makes up. */
function coverage(side: number, size: number): { readonly first: number; readonly shares: readonly number[] }[] {
  const step = side / size;
  return Array.from({ length: size }, (_, index) => {
    const start = index * step;
    const end = Math.min(side, start + step);
    const first = Math.floor(start);
    const shares: number[] = [];
    for (let at = first; at < end; at += 1) shares.push((Math.min(at + 1, end) - Math.max(at, start)) / step);
    return { first, shares };
  });
}
