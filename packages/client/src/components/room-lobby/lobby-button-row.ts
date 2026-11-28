import { html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "./mc-lobby-button/mc-lobby-button.js";
import type { LobbyButtonRow } from "./room-lobby.types.js";

/**
 * One to three `mc-lobby-button`s across one row in equal widths (a plus and a minus, a pair of choices), as an `@mc/ui`
 * `mc-button-row`. An empty row draws nothing. It raises nothing of its own: each button's `mc-pressed` bubbles to the
 * section's `FeatureRelay`.
 */
export function lobbyButtonRow(row: LobbyButtonRow): TemplateResult | typeof nothing {
  if (row.length === 0) return nothing;
  return html`<mc-button-row
    >${repeat(
      row,
      (button) => button.stop,
      (button) => html`<mc-lobby-button .model=${button}></mc-lobby-button>`,
    )}</mc-button-row
  >`;
}
