/** Moves the picture a side of the table was drawn with (`view/side-picture.ts` says where to). */

import type Phaser from "phaser";
import type { Rect } from "../../view/layout.js";
import { posedStrip, posedX, posedY, type PicturePose } from "../../view/side-picture.js";

export interface SidePicture {
  readonly region: Rect;
  /** Where the whole texture lies at rest, and its scale. */
  readonly at: { readonly x: number; readonly y: number; readonly scale: number };
  readonly alpha: number;
  readonly strips: readonly { readonly image: Phaser.GameObjects.Image; readonly rect: Rect }[];
  /** Where the character stands: a pose's scale is about the middle of it. */
  readonly foot: number;
  /** Which way is off the table: -1 for left. */
  readonly away: -1 | 1;
}

export function poseSidePicture(
  picture: Omit<SidePicture, "away" | "foot"> & { readonly foot?: number },
  pose: PicturePose,
): void {
  const { region, at } = picture;
  const foot = picture.foot ?? region.y + region.height;
  const x = posedX(region, pose, at.x);
  const y = posedY(foot, pose, at.y);
  const scale = at.scale * pose.scale;
  for (const { image, rect } of picture.strips) {
    const shown = posedStrip(rect, region, foot, pose);
    image.setVisible(shown !== null);
    if (!shown) continue;
    image
      .setPosition(x, y)
      .setScale(scale)
      .setAlpha(picture.alpha * pose.alpha)
      .setCrop(
        (shown.x - x) / scale,
        (shown.y - y) / scale,
        shown.width / scale,
        // A hair over, so no seam shows between strips.
        (shown.height + 0.5) / scale,
      );
  }
}
