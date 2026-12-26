import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { EntranceController } from "../../shared/entrance.controller.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { BoardMomentMember, BoardMomentModel } from "../../../../view/campaign-moment/moment.types.js";
import { McMomentBoardStyles } from "./mc-moment-board.styles.js";

/** Where each chair stands across the picture, and how high (the middle one is farther back). */
const SEATS = [
  { x: 62, y: 62 },
  { x: 160, y: 52 },
  { x: 258, y: 62 },
];

/** A seated figure in silhouette before a high-backed chair: head, collar and shoulders. */
const sitter = svg`<path class="back" d="M-30 46V-24Q0-38 30-24V46Z"></path>
  <path class="figure" d="M-34 46Q-34 18-17 13L-6 9V3H6V9L17 13Q34 18 34 46Z"></path>
  <ellipse class="figure" cx="0" cy="-9" rx="12" ry="14"></ellipse>
  <path class="collar" d="M-7 11L0 27L7 11M0 27V46"></path>`;
/** The chair turned away: all the room sees is its back. */
const turnedChair = svg`<path class="away" d="M-28 46V-18Q0-34 28-18V46Z"></path>
  <path class="seam" d="M0-22V40M-16-10Q0-16 16-10"></path>`;

/**
 * # Campaign moment: the Board convenes
 * Agents of S.H.I.E.L.D.'s Executive Board (#1682): three chairs round a table under a lamp that burns lower the more
 * secrets are held, a flipped member's chair turned away, and each member's secrets counted. The lamp comes on, the
 * chairs arrive, the files drop on the table. Nothing here says who the mole is.
 *
 * @element mc-moment-board
 * @prop model - `BoardMomentModel`.
 * @attr entering - While the meeting opens, set by the entrance.
 */
export class McMomentBoard extends LitElement {
  static override styles = [EntranceStyles, McMomentBoardStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: BoardMomentModel | null;

  readonly #entrance = new EntranceController(this, { durationMs: 2400 });

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(): void {
    if (this.model) this.#entrance.play(this.model.reducedMotion, this.model.key);
  }

  #picture(m: BoardMomentModel) {
    return html`<div
      class="stage"
      role="img"
      aria-label=${m.pictureLabel}
      style=${styleMap({ "--light": String(m.light) })}
    >
      <svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <g class="light"><path class="cone" d="M148 26H172L300 170H20Z"></path></g>
        <path class="cord" d="M160 0V14"></path>
        <path class="shade" d="M144 28Q146 12 160 12Q174 12 176 28Z"></path>
        <ellipse class="bulb" cx="160" cy="29" rx="9" ry="3"></ellipse>
        ${m.members.map((member, index) => {
          const seat = SEATS[index % SEATS.length]!;
          return svg`<g transform="translate(${seat.x} ${seat.y})"><g class="chair" style="--i:${index}"
            ?data-turned=${member.turned}>${member.turned ? turnedChair : sitter}</g></g>`;
        })}
        <ellipse class="table" cx="160" cy="138" rx="148" ry="32"></ellipse>
        ${m.members.map((member, index) => {
          const seat = SEATS[index % SEATS.length]!;
          return Array.from(
            { length: member.secrets },
            (
              _,
              at,
            ) => svg`<g transform="translate(${seat.x - member.secrets * 8 + at * 16} ${index === 1 ? 118 : 126})">
              <path class="file" style="--i:${at + index * 2}" d="M0 0H6L8 3H14V18H0Z"></path></g>`,
          );
        })}
      </svg>
    </div>`;
  }

  #member(member: BoardMomentMember) {
    return html`<li ?data-turned=${member.turned}>
      <h3>${member.name}</h3>
      <p class="secrets">${member.secretsText}</p>
      ${member.change ? html`<p class="change">${member.change}</p>` : nothing}
      ${member.turnedText ? html`<p class="turned">${member.turnedText}</p>` : nothing}
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section aria-labelledby="heading">
      <h2 id="heading">${m.heading.toLocaleUpperCase()}</h2>
      <p class="summary">${m.summary}</p>
      ${this.#picture(m)}
      <ul class="members mc-enter-rows">
        ${m.members.map((member) => this.#member(member))}
      </ul>
      ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
    </section>`;
  }
}
