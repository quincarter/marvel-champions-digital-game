import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import type { McDeckRowModel } from "@mc/ui";
import { McLobbySeatRowStyles } from "./mc-lobby-seat-row.styles.js";
import type { LobbySeatRowModel } from "./mc-lobby-seat-row.types.js";
import "../mc-lobby-button/mc-lobby-button.js";
import { lobbyButtonRow } from "../lobby-button-row.js";

/**
 * # Lobby seat row
 * One seat of the room: the hero's picture (a "?" frame until a deck), the tag ("SEAT 2 · PRESET"), the deck's hero, detail
 * and mods or "No deck yet", who holds it (a filled dot while connected, a hollow one otherwise, always with the words),
 * "requested by me", a boxed "Different build", and a column of buttons (Ask / Take / Leave / Withdraw / Remove, Play,
 * Give to...). Under the row, in order: the open Give list, a deck the host turned down (boxed, headed with "!"), a Mod Store
 * link per missing mod, the deck button, and each request with Approve and Deny. My own seat has the heavier frame.
 * Every button is an `mc-lobby-button`; the deck part is an `mc-deck-row` in its seat look (the hero picture is a card picture).
 *
 * @element mc-lobby-seat-row
 * @prop model - The seat (`LobbySeatRowModel`); null draws nothing.
 * @fires mc-pressed - From each button (the section's relay raises the `mc-room-lobby` event).
 * @fires mc-card-hover - From the hero picture (`card-id` on its tile).
 * @fires mc-card-hover-end - See `mc-card-hover`.
 * @fires mc-card-inspect - See `mc-card-hover`.
 */
export class McLobbySeatRow extends LitElement {
  static override styles = [McLobbySeatRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LobbySeatRowModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  /** A "give to" list that has just opened lies in view (on a phone it would otherwise open below the fold). */
  protected override updated(changed: PropertyValues<this>): void {
    if (!changed.has("model")) return;
    const before = changed.get("model") as LobbySeatRowModel | null | undefined;
    const opened = this.model?.give?.open === true && before?.give?.open !== true;
    if (opened) this.renderRoot.querySelector<HTMLElement>(".give")?.scrollIntoView?.({ block: "nearest" });
  }

  /** The deck part of the seat as an `mc-deck-row` in its seat look: the hero's picture, the tag, the hero and its detail. */
  #deck(row: LobbySeatRowModel): McDeckRowModel {
    const deck = row.deck;
    return {
      deckId: row.id,
      name: deck ? deck.hero : row.noDeck,
      source: deck ? deck.detail : "",
      stamps: [],
      verdict: "",
      legal: true,
      picture: deck ? deck.picture : null,
      seatLabel: "",
      disabled: null,
      cardId: deck?.cardId ?? null,
      identityPrinting: deck?.identityPrinting ?? null,
      eyebrow: row.tag,
      lines: deck?.mods ? [deck.mods] : [],
      ...(deck ? {} : { blank: "?", dim: true }),
    };
  }

  #holder(row: LobbySeatRowModel) {
    const filled = row.holder.held && row.holder.connected;
    return html`<span slot="words" class="holder" data-held=${row.holder.held}>
        <span class="dot" ?data-filled=${filled} aria-hidden="true"></span>
        <span class="who">${row.holder.text}</span>
      </span>
      ${row.requestedByMe ? html`<span slot="words" class="asked">${row.requestedByMe}</span>` : nothing}
      ${row.holdingUp ? html`<span slot="words" class="holding">${row.holdingUp}</span>` : nothing}
      ${row.mismatch ? html`<span slot="words" class="mismatch">${row.mismatch}</span>` : nothing}
      ${row.ready ? html`<span slot="words" class="ready" data-ready=${row.ready}>${row.ready}</span>` : nothing}`;
  }

  #buttons(row: LobbySeatRowModel) {
    const { action, play, give } = row;
    if (!action && !play && !give) return nothing;
    return html`<div slot="actions" class="buttons">
      ${action ? html`<mc-lobby-button .model=${action}></mc-lobby-button>` : nothing}
      ${play ? html`<mc-lobby-button .model=${play}></mc-lobby-button>` : nothing}
      ${give ? html`<mc-lobby-button .model=${give.toggle}></mc-lobby-button>` : nothing}
    </div>`;
  }

  #giveList(row: LobbySeatRowModel) {
    const give = row.give;
    if (!give?.open) return nothing;
    return html`<div class="give" data-give=${row.id}>
      ${
        give.candidates.length === 0
          ? html`<p class="nobody">${give.nobody}</p>`
          : repeat(
              give.candidates,
              (candidate) => candidate.stop,
              (candidate) => html`<mc-lobby-button .model=${candidate}></mc-lobby-button>`,
            )
      }
    </div>`;
  }

  #problem(row: LobbySeatRowModel) {
    const problem = row.problem;
    if (!problem) return nothing;
    return html`<div class="problem" role="alert">
      <span class="mark" aria-hidden="true">!</span>
      <div class="problem-words">
        <span class="problem-heading">${problem.heading}</span>
        <span class="problem-title">${problem.title}</span>
        <span class="problem-reason">${problem.reason}</span>
      </div>
    </div>`;
  }

  #missing(row: LobbySeatRowModel) {
    return repeat(
      row.missingMods,
      (mod) => mod.store.stop,
      (mod) =>
        html`<div class="mod">
          <p class="mod-text">${mod.text}</p>
          <mc-lobby-button .model=${mod.store}></mc-lobby-button>
        </div>`,
    );
  }

  #requests(row: LobbySeatRowModel) {
    return repeat(
      row.requests,
      (request) => request.approve.stop,
      (request) =>
        html`<div class="request">
          <p class="request-text">${request.text}</p>
          ${lobbyButtonRow([request.approve, request.deny])}
        </div>`,
    );
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    return html`<article class="row" ?data-mine=${row.mine} data-seat=${row.id}>
      <div class="top">
        <mc-deck-row look="seat" .model=${this.#deck(row)}>${this.#holder(row)} ${this.#buttons(row)}</mc-deck-row>
      </div>
      ${this.#giveList(row)} ${this.#problem(row)} ${this.#missing(row)}
      ${row.deckButton ? html`<mc-lobby-button .model=${row.deckButton}></mc-lobby-button>` : nothing}
      ${this.#requests(row)}
    </article>`;
  }
}
