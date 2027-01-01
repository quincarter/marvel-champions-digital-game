import { html, nothing, type PropertyDeclarations } from "lit";
import "../mc-seats-part/mc-seats-part.js";
import { SeatsElement } from "../SeatsElement.js";
import type { SeatModel } from "../seats.types.js";
import { McSeatCardStyles } from "./mc-seat-card.styles.js";

/**
 * # Seat card
 * One of the four seats on the wide layout: a portrait thumbnail, the red seat label, the Bangers hero name, a meta line
 * and, on a filled seat, the deck's name on one truncated line and its ✕. The frame (solid, dashed or thin) says the
 * seat's state without the colour. A reachable seat is one stop, `seat:<index>`; the ✕ is `seat-clear:<deck id>`.
 *
 * @element mc-seat-card
 * @prop model - The seat (`SeatModel`).
 * @fires mc-seats - `{ type: "seat", index }` or `{ type: "clear", index, deckId }`.
 */
export class McSeatCard extends SeatsElement {
  static override styles = [McSeatCardStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: SeatModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const seat = this.model;
    if (!seat) return nothing;
    const filled = seat.frame === "filled" || seat.frame === "activeFilled";
    return html`<div class="face" data-frame=${seat.frame}>
      ${
        filled && seat.picture
          ? html`<mc-picture-tile class="thumb" .picture=${seat.picture} .frame=${1}></mc-picture-tile>`
          : nothing
      }
      <div class="words">
        <span class="label">${seat.label}</span>
        ${
          filled
            ? html`<span class="name">${seat.name ?? "?"}</span>
                ${seat.meta ? html`<span class="meta">${seat.meta}</span>` : nothing}
                ${seat.deck ? html`<span class="deck">${seat.deck}</span>` : nothing}`
            : seat.empty
              ? html`<span class="empty">${seat.empty}</span>`
              : nothing
        }
      </div>
      ${
        seat.frame === "locked"
          ? nothing
          : html`<mc-seats-part .action=${{ type: "seat", index: seat.index }}
              ><button
                type="button"
                class="press"
                data-stop=${`seat:${seat.index}`}
                aria-label=${[seat.label, seat.name ?? seat.empty ?? "", filled ? (seat.deck ?? "") : ""]
                  .filter((part) => part !== "")
                  .join(", ")}
              ></button
            ></mc-seats-part>`
      }
      ${
        filled && seat.clearLabel !== null
          ? html`<mc-seats-part .action=${{ type: "clear", index: seat.index, deckId: seat.deckId }}
              ><button
                type="button"
                class="clear"
                data-stop=${`seat-clear:${seat.deckId ?? seat.index}`}
                aria-label=${seat.clearLabel}
              >
                ✕
              </button></mc-seats-part
            >`
          : nothing
      }
    </div>`;
  }
}
