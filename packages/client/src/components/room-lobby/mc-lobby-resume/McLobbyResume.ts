import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import { lobbyButtons } from "../lobby-button-row.js";
import { McLobbyResumeStyles } from "./mc-lobby-resume.styles.js";
import type { LobbyResumeModel, LobbyResumeRowModel } from "./mc-lobby-resume.types.js";
import "../mc-lobby-button/mc-lobby-button.js";

/** A mark per tone, so a standing never rests on colour alone. */
const MARK: Record<LobbyResumeRowModel["tone"], string> = { ok: "✓", wait: "~", warn: "!", none: "–" };

/**
 * # Lobby resume section
 * Whose copy of a campaign run is where, under a campaign room's banner (docs/online-campaigns.md 6.4). The host sees
 * one row
 * per seat holder (hero, holder, how their copy stands against the table's, the seat they held last time), why Start is
 * blocked and how to clear it, and, when another holder's copy is the newest, who should host instead. A guest sees
 * what this
 * device's copy is doing, the "no copy is kept" line, and, when the copy is another line than the table's, the conflict
 * prompt with Replace and Keep mine. Every press is an `mc-lobby-button`, relayed by this section's `FeatureRelay`.
 *
 * @element mc-lobby-resume
 * @prop model - The section (`LobbyResumeModel`); null draws nothing.
 * @fires mc-room-lobby - `{ type: "campaign", what: "replace" | "keep" }` from the prompt's buttons.
 */
export class McLobbyResume extends LitElement {
  static override styles = [McLobbyResumeStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LobbyResumeModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  #row(row: LobbyResumeRowModel) {
    return html`<li class="row" data-tone=${row.tone} data-seat=${row.seat}>
      <span class="who"><span class="hero">${row.hero}</span><span class="holder">${row.holder}</span></span>
      <span class="standing"><span class="mark" aria-hidden="true">${MARK[row.tone]}</span>${row.standing}</span>
      ${row.hint ? html`<span class="hint">${row.hint}</span>` : nothing}
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const { blocked, own, prompt } = m;
    return html`<section class="resume" aria-label=${m.heading}>
      <span class="heading">${m.heading}</span>
      ${
        own
          ? html`<p class="own" data-tone=${own.tone} role="status">${own.text}</p>
              ${own.notKept ? html`<p class="not-kept">${own.notKept}</p>` : nothing}`
          : nothing
      }
      ${
        m.rows.length > 0
          ? html`<ul class="rows">
              ${repeat(
                m.rows,
                (row) => row.seat,
                (row) => this.#row(row),
              )}
            </ul>`
          : nothing
      }
      ${
        blocked
          ? html`<div class="blocked" role="status">
              <p class="blocked-heading">${blocked.heading}</p>
              ${blocked.reasons.map((line) => html`<p class="line">${line}</p>`)}
              ${blocked.how.map((line) => html`<p class="line how">${line}</p>`)}
            </div>`
          : nothing
      }
      ${m.hostBehind ? html`<p class="line behind">${m.hostBehind}</p>` : nothing}
      ${m.handTo ? html`<p class="line hand">${m.handTo}</p>` : nothing}
      ${
        prompt
          ? html`<div class="prompt" role="group" aria-label=${prompt.title}>
              <p class="prompt-title">${prompt.title}</p>
              <p class="line">${prompt.body}</p>
              <div class="buttons">${lobbyButtons([prompt.replace, prompt.keep])}</div>
            </div>`
          : nothing
      }
    </section>`;
  }
}
