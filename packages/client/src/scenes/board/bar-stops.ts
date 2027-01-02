/**
 * Makes a mode bar's buttons reachable from a pad or keyboard (the bars over the hand: Pay, Play it, a form, a
 * helper's Approve). Until now only a mouse or a finger could press them; the focus route had no stop for them.
 *
 * A bar's Cancel (or Decline, when it backs the play out) is the route's `cancel` stop; every other button is a `bar`
 * stop in draw order, with a focus ring on its rect. The bar's forward button is `primary`: Start / Menu presses it
 * (`BoardScene#pressPrimary`), and its glyph says so.
 */

import { McButton, type McButtonOptions } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import type { BarStop, BoardDrawContext } from "./context.js";
import { focusKey } from "./selection.js";

/** The bar's way out: the focus route's `cancel` stop, with its glyph (B / Esc) beside the word. */
export function addBarCancel(ctx: BoardDrawContext, options: McButtonOptions): McButton {
  const button = new McButton(ctx.scene, options);
  ctx.frame.buttons.push(button);
  ctx.frame.focusRects.set(focusKey({ kind: "cancel" }), options.rect);
  ctx.hints.button(button, ["cancel"], "paper");
  return button;
}

/**
 * Any other button on the bar: a `bar` focus stop whose press is the button's own click, and the Start glyph when it
 * is the bar's forward one (`primary`).
 */
export function addBarButton(
  ctx: BoardDrawContext,
  options: McButtonOptions,
  extra: { readonly primary?: boolean; readonly start?: boolean; readonly key?: string } = {},
): McButton {
  const button = new McButton(ctx.scene, options);
  ctx.frame.buttons.push(button);
  const enabled = options.enabled !== false;
  addBarStop(ctx, options.rect, options.onClick, {
    primary: extra.primary === true,
    enabled,
    start: extra.start === true,
    ...(extra.key ? { key: extra.key } : {}),
  });
  if (extra.primary === true && enabled) ctx.hints.button(button, ["confirm"], "paper");
  return button;
}

/** A `bar` focus stop for something drawn without a button: a card face on a sheet (`searched-pick-sheet.ts`). */
export function addBarStop(
  ctx: BoardDrawContext,
  rect: Rect,
  press: () => void,
  extra: Partial<Omit<BarStop, "rect" | "press">> = {},
): void {
  const index = ctx.frame.barStops.length;
  ctx.frame.barStops.push({
    rect,
    press,
    primary: extra.primary === true,
    enabled: extra.enabled !== false,
    ...(extra.inspect ? { inspect: extra.inspect } : {}),
    ...(extra.zoom ? { zoom: extra.zoom } : {}),
    ...(extra.key ? { key: extra.key } : {}),
    ...(extra.start ? { start: true } : {}),
  });
  ctx.frame.focusRects.set(focusKey({ kind: "bar", index }), rect);
}
