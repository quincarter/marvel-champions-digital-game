/**
 * What the player set on each table layout (`Settings.layoutOptions`), held here for placing the zones, which reads
 * neither the settings nor the session. The session keeps it up to date.
 */

import type { LayoutOptionValues, Settings } from "../settings.js";

let held: Settings["layoutOptions"] = {};

export const holdLayoutOptions = (options: Settings["layoutOptions"]): void => {
  held = options;
};

export const heldLayoutOptions = (layoutId: string): LayoutOptionValues | undefined =>
  Object.hasOwn(held, layoutId) ? held[layoutId] : undefined;
