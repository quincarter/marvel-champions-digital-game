import { html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "./mc-lobby-button/mc-lobby-button.js";
import type { LobbyButtonModel, LobbyButtonRow } from "./room-lobby.types.js";

/**
 * The one keyed sequence of lobby buttons (the footer's, the chat window's, a row's): each is keyed by its stop, so a button that
 * leaves or arrives (Start, Close room, Back) never lends its element to another while a press is armed on it. `extra` is a
 * class for the buttons, where a section styles them.
 */
export function lobbyButtons(buttons: readonly LobbyButtonModel[], extra = ""): TemplateResult {
  return html`${repeat(
    buttons,
    (button) => button.stop,
    (button) => html`<mc-lobby-button class=${extra} .model=${button}></mc-lobby-button>`,
  )}`;
}

/**
 * One to three `mc-lobby-button`s across one row in equal widths (a plus and a minus, a pair of choices), as an `@mc/ui`
 * `mc-button-row`. An empty row draws nothing. It raises nothing of its own: each button's `mc-pressed` bubbles to the
 * section's `FeatureRelay`.
 */
export function lobbyButtonRow(row: LobbyButtonRow): TemplateResult | typeof nothing {
  if (row.length === 0) return nothing;
  return html`<mc-button-row>${lobbyButtons(row)}</mc-button-row>`;
}
