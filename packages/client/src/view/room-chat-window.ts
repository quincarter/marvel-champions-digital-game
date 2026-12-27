/**
 * Whether the table's room chat is a window the player can move and pop out (issue #659): only over a table of loose
 * cards on a desktop. Everywhere else it is the centred dialog.
 */
import type { FormFactor } from "./layout.js";

export const chatInWindow = (layout: { readonly looseCards?: boolean; readonly formFactor: FormFactor }): boolean =>
  layout.looseCards === true && layout.formFactor === "desktop";
