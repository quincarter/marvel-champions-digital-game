/**
 * The one adapter for a dialog's buttons: every in-room and online dialog builds its footer with `dialogButton` and reads
 * a press with `ownedDialogKey`, so key lookup, glyph hang and the owned-event rule live here once.
 *
 * `mc-popup-button` raises a bubbling `mc-activate` `{ key }`. A dialog owns only the keys it drew: an activation with an
 * unknown or missing key (a nested reusable control, another feature's) is left alone, unstopped and unread, and so
 * can never be taken for Continue, Send or Cancel. An owned one is stopped here so nothing above hears it twice.
 */
import type { ControlGlyphs, PopupButton } from "@mc/ui";
import { html, nothing, type TemplateResult } from "lit";

/**
 * The key of an `mc-activate` the dialog owns, stopping the event; null (untouched) otherwise. A name in the allowlist is not
 * ownership (a nested popup can have a button called `cancel` too), so the event must also have been raised by an enabled
 * `mc-popup-button` drawn in the same render root as the listening element, inside the listening dialog and no nearer
 * `mc-dialog` (so a nested dialog's buttons, even in the same root and with the same key, are the nested one's), whose
 * button carries that key.
 */
export function ownedDialogKey(event: Event, owned: readonly string[]): string | null {
  const key = (event as CustomEvent<{ key?: unknown }>).detail?.key;
  if (typeof key !== "string" || !owned.includes(key)) return null;
  const origin = event.composedPath()[0] as (Element & { button?: PopupButton | null }) | undefined;
  const listener = event.currentTarget as Node | null;
  if (!origin || origin.localName !== "mc-popup-button" || !listener) return null;
  if (origin.getRootNode() !== listener.getRootNode()) return null;
  // Render-root equality is not ownership: a nested dialog authored in the same root (a confirmation in the outer dialog's
  // slotted body) shares it. The dialog owns a press only when it is the nearest `mc-dialog` the press came up through.
  const nearest = event.composedPath().find((node) => node instanceof Element && node.localName === "mc-dialog");
  if (nearest !== listener) return null;
  if (origin.button?.key !== key || origin.button.disabled !== undefined) return null;
  event.stopPropagation();
  return key;
}

/**
 * Whether an `mc-dialog-dismiss` (scrim tap, swipe) is the listening dialog's own, stopping it when it is. The event bubbles
 * and is composed, so a nested dialog's dismiss with no handler of its own reaches its parent: the dialog owns a dismissal
 * only when it is the nearest `mc-dialog` on the event's path. A nested one's is left alone and unstopped.
 */
export function ownedDialogDismiss(event: Event): boolean {
  const nearest = event.composedPath().find((node) => node instanceof Element && node.localName === "mc-dialog");
  if (!nearest || nearest !== event.currentTarget) return false;
  event.stopPropagation();
  return true;
}

/** Every button key a list of dialog buttons carries (the dialog's allowlist for `ownedDialogKey`). */
export const dialogKeys = (buttons: readonly (PopupButton | null | undefined)[]): string[] =>
  buttons.filter((button): button is PopupButton => !!button).map((button) => button.key);

/** One dialog button with its key or pad glyph, optionally in a named slot of the dialog. */
export function dialogButton(
  button: PopupButton | null | undefined,
  glyphs: ControlGlyphs | undefined,
  options: { readonly slot?: string; readonly className?: string } = {},
): TemplateResult | typeof nothing {
  if (!button) return nothing;
  return html`<mc-popup-button
    slot=${options.slot ?? nothing}
    class=${options.className ?? nothing}
    .button=${button}
    .glyph=${glyphs?.[button.key] ?? null}
  ></mc-popup-button>`;
}
