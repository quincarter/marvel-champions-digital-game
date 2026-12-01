/** Hold Y: the picture of the focused modular tile, enlarged beside it (the desktop hover, for a pad or the keyboard). */
import type { McSetTile } from "../../components/set-tile/mc-set-tile/McSetTile.js";
import { collectStops } from "../../dom/element-stops.js";
import type { PinTarget } from "../../services/hover/hover-service.js";

/** What to enlarge for the focus stop `key` (null: a stop with no picture), read live from the page, in viewport pixels. */
export function zoomPinOf(page: ParentNode, key: string | null | undefined): PinTarget | null {
  if (!key?.startsWith("modular:")) return null;
  const stop = collectStops(page).find((s) => s.key === key);
  const host = (stop?.element.getRootNode() as ShadowRoot | undefined)?.host as McSetTile | undefined;
  const picture = host?.tile?.picture;
  const pic = host?.shadowRoot?.querySelector(".pic");
  if (!picture || !pic) return null;
  const r = pic.getBoundingClientRect();
  return {
    cardId: picture.cardId as string,
    ...(picture.face ? { face: picture.face } : {}),
    rect: { x: r.left, y: r.top, width: r.width, height: r.height },
  };
}
