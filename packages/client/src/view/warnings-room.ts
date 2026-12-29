/** Where the warning strips (cards discarded, a loss countdown, a card removed) are laid out. */

import type { Rect } from "./layout.js";
import { peekTopClear } from "./peek-banner.js";

/**
 * A layout names the place in `BoardLayout.warnings`: the strips are centred across it from its top. Without one they
 * are centred across `column` under the title bar.
 */
export function warningsRoom(
  warnings: Rect | undefined,
  column: Rect,
  viewport: Rect,
): { readonly area: Rect; readonly topClear: number } {
  if (!warnings) return { area: column, topClear: peekTopClear(viewport) };
  return { area: { x: warnings.x, y: 0, width: warnings.width, height: column.height }, topClear: warnings.y };
}
