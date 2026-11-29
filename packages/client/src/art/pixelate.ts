/**
 * A part of a picture (`crop`, in the picture's own pixels) drawn `cells` across, one pixel to a cell and as many down as keeps its aspect:
 * so few pixels that no panel line or figure reads through, and cheap to hold (a sealed issue's comic page on The Run). Shared by the picture
 * bake's client and its worker (`workers/picture-bake.worker.ts`), so it is pure and imports nothing that needs the page.
 */
export interface PixelateCrop {
  readonly crop: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly cells: number;
}

/** The size of a pixelated bake: `cells` wide, the crop's aspect tall (at least one cell). */
export function pixelatedSizeOf(pixelate: PixelateCrop): { readonly width: number; readonly height: number } {
  const { crop, cells } = pixelate;
  return { width: cells, height: Math.max(1, Math.round((cells * crop.h) / Math.max(1, crop.w))) };
}
