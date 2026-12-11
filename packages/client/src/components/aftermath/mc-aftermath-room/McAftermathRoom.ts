import { html, nothing, type PropertyDeclarations } from "lit";
import { AftermathElement } from "../shared/AftermathElement.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathRoomButtonModel, AftermathRoomModel } from "../aftermath.types.js";
import { McAftermathRoomStyles } from "./mc-aftermath-room.styles.js";

/**
 * # Aftermath room strip
 * The online host's view of the table above the heroes' columns: each hero with who holds it and where its answer stands ("Waiting
 * for Ana", "Answered"), "Answer for <hero>" and "Hand to..." on a hero whose player is away, and, for a group question, the host's
 * proposal with each hero's Fine / Wait mark (advice only). The bar's own button locks the proposal. It decides nothing: every press
 * is an `mc-aftermath` event the scene answers.
 *
 * @element mc-aftermath-room
 * @prop model - `AftermathRoomModel`.
 * @fires mc-aftermath - `{ type: "room-answer" | "room-hand" | "room-give" }`.
 */
export class McAftermathRoom extends AftermathElement {
  static override styles = [AftermathTextStyles, McAftermathRoomStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: AftermathRoomModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #button(button: AftermathRoomButtonModel, press: () => void) {
    return html`<mc-hint-button
      class="action"
      kind="secondary"
      .stop=${button.stop}
      data-stop=${button.stop}
      .label=${button.label}
      ?selected=${button.active}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        press();
      }}
    ></mc-hint-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h3 class="label heading">${m.heading}</h3>
      <ul class="seats">
        ${m.seats.map(
          (seat) =>
            html`<li class="seat" data-tone=${seat.tone} data-seat=${seat.seat}>
              <span class="display hero">${seat.hero.toLocaleUpperCase()}</span>
              <span class="body line">${seat.line}</span>
              ${
                seat.answer || seat.hand
                  ? html`<span class="actions">
                      ${
                        seat.answer
                          ? this.#button(seat.answer, () => this.emit({ type: "room-answer", seat: seat.seat }))
                          : nothing
                      }
                      ${
                        seat.hand
                          ? this.#button(seat.hand.button, () => this.emit({ type: "room-hand", seat: seat.seat }))
                          : nothing
                      }
                    </span>`
                  : nothing
              }
              ${
                seat.hand?.open
                  ? html`<span class="candidates">
                      ${
                        seat.hand.candidates.length === 0
                          ? html`<span class="body none">${seat.hand.nobody}</span>`
                          : seat.hand.candidates.map((candidate) =>
                              this.#button({ stop: candidate.stop, label: candidate.label, active: false }, () =>
                                this.emit({ type: "room-give", seat: seat.seat, participant: candidate.participant }),
                              ),
                            )
                      }
                    </span>`
                  : nothing
              }
            </li>`,
        )}
      </ul>
      ${m.proposals.map(
        (proposal) =>
          html`<section class="proposal" data-key=${proposal.key}>
            <p class="body question">${proposal.text}</p>
            <p class="body picked">${proposal.proposed}</p>
            <ul class="marks">
              ${proposal.marks.map((mark) => html`<li class="mark" data-tone=${mark.tone}>${mark.text}</li>`)}
            </ul>
            <p class="label advice">${proposal.locked ?? proposal.advice}</p>
          </section>`,
      )}
      ${m.note ? html`<p class="body note" role="status">${m.note}</p>` : nothing}`;
  }
}
