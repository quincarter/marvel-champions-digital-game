/** A teammate's table opens: their mat wipes across yours from its right edge, over the picture of yours. */
import type { PeekedTable, TableEntrance } from "../table-layout.js";
import { matRects } from "./playmat-zones.js";

export const WIPE = { durationMs: 520, easing: "cubic-bezier(.2,.8,.3,1)" } as const;

/** `inset()` showing `rect` of a `viewport` sized picture, with its right `gone` share cut away. */
export function wipeClip(
  rect: { x: number; y: number; width: number; height: number },
  viewport: { width: number; height: number },
  gone: number,
): string {
  const share = (value: number, of: number): string => `${(Math.max(0, value / of) * 100).toFixed(3)}%`;
  const right = viewport.width - rect.x - rect.width * (1 - gone);
  const bottom = viewport.height - rect.y - rect.height;
  return `inset(${share(rect.y, viewport.height)} ${share(right, viewport.width)} ${share(bottom, viewport.height)} ${share(rect.x, viewport.width)})`;
}

export function peekMat({ layout, picture }: PeekedTable): TableEntrance {
  const mat = matRects(layout).hero;
  if (!mat) return Object.assign(() => void (picture.style.display = "none"), { durationMs: 0 });
  // Only the player's mat of the old picture stays up, and gives way to the new one under it.
  const wipe = picture.animate(
    [{ clipPath: wipeClip(mat, layout.viewport, 0) }, { clipPath: wipeClip(mat, layout.viewport, 1) }],
    {
      duration: WIPE.durationMs,
      easing: WIPE.easing,
      fill: "both",
    },
  );
  const end = (): void => {
    wipe.cancel();
    picture.style.display = "none";
  };
  return Object.assign(end, { durationMs: WIPE.durationMs });
}
