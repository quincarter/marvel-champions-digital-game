/**
 * Where Table view's panel stands and where the live table goes beside it, for a screen size: a wide screen gets a
 * panel down its right side, a tall one a sheet at its foot. The table keeps its own layout and is only drawn smaller,
 * so what the player sees is what they get back.
 */
import type { Rect } from "./layout.js";

export interface TableViewFit {
  readonly panel: "side" | "sheet";
  readonly panelRect: Rect;
  /** The whole screen's picture, scaled to `scale` with its top left corner at `x`, `y`. */
  readonly table: { readonly x: number; readonly y: number; readonly scale: number };
}

const MARGIN = 24;

export function tableViewFit(width: number, height: number): TableViewFit {
  if (width > height) {
    const panel = Math.min(470, Math.round(width * 0.42));
    const scale = Math.min((width - panel - 2 * MARGIN) / width, (height - 2 * MARGIN) / height);
    return {
      panel: "side",
      panelRect: { x: width - panel, y: 0, width: panel, height },
      table: { x: (width - panel - width * scale) / 2, y: (height - height * scale) / 2, scale },
    };
  }
  // Never most of a short screen (a browser's bars, two apps side by side): the panel scrolls, the table cannot.
  const sheet = Math.min(height < 700 ? 404 : 470, Math.round(height * 0.6));
  const scale = (height - sheet - 34) / height;
  return {
    panel: "sheet",
    panelRect: { x: 0, y: height - sheet, width, height: sheet },
    table: { x: (width - width * scale) / 2, y: 10, scale },
  };
}
