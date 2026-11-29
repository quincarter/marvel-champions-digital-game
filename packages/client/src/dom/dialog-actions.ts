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

/** The key of an `mc-activate` the dialog owns (it is one of `owned`), stopping the event; null (untouched) otherwise. */
export function ownedDialogKey(event: Event, owned: readonly string[]): string | null {
  const key = (event as CustomEvent<{ key?: unknown }>).detail?.key;
  if (typeof key !== "string" || !owned.includes(key)) return null;
  event.stopPropagation();
  return key;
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
