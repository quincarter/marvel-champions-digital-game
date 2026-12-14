import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { svgOpTemplate } from "@mc/ui";
import type { PlayPlatform } from "../../../platform/play-platform.js";
import { playPlatformMarkOf } from "../../../view/play-platform-mark.js";
import { PLATFORM_ICON_VIEWBOX, playPlatformSvgOps } from "../../../view/play-platform-svg.js";
import { McLobbyPeopleStyles } from "./mc-lobby-people.styles.js";
import type { LobbyPeopleModel, LobbyPersonModel } from "./mc-lobby-people.types.js";

/**
 * # Lobby people
 * Who is in the room: the heading, then a card per person (name, a boxed role in capitals, the device as words beside its
 * small platform icon, and the seats and build note), or with `compact` one line each (the Epic and Competitive panels).
 * The icon never stands alone: the device words are always beside it.
 *
 * @element mc-lobby-people
 * @prop model - The people (`LobbyPeopleModel`); null draws nothing.
 */
export class McLobbyPeople extends LitElement {
  static override styles = [McLobbyPeopleStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LobbyPeopleModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #device(person: LobbyPersonModel) {
    if (!person.device) return nothing;
    const mark = person.platform ? playPlatformMarkOf({ platform: person.platform as PlayPlatform }) : null;
    return html`<div class="device">
      ${
        mark
          ? html`<svg
              class="icon"
              viewBox=${`0 0 ${PLATFORM_ICON_VIEWBOX[0]} ${PLATFORM_ICON_VIEWBOX[1]}`}
              aria-hidden="true"
            >
              ${playPlatformSvgOps(mark, "currentColor", 0.85).map((op) => svgOpTemplate(op))}
            </svg>`
          : nothing
      }
      <span>${person.device}</span>
    </div>`;
  }

  #ping(person: LobbyPersonModel) {
    if (!person.ping) return nothing;
    return html`<div class="ping" data-quality=${person.pingQuality ?? "none"}>
      <span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
      <span>${person.ping}</span>
    </div>`;
  }

  #person(person: LobbyPersonModel) {
    return html`<li class="person" data-person=${person.id}>
      <div class="top">
        <span class="name">${person.name}</span>
        <span class="role">${person.role}</span>
      </div>
      ${this.#device(person)} ${this.#ping(person)}
      ${person.more ? html`<div class="more">${person.more}</div>` : nothing}
      ${person.ready ? html`<div class="ready" data-ready=${person.ready}>${person.ready}</div>` : nothing}
    </li>`;
  }

  override render() {
    const people = this.model;
    if (!people) return nothing;
    return html`<mc-section-heading .label=${people.heading}></mc-section-heading>
      <ul class="people" ?data-compact=${people.compact}>
        ${repeat(
          people.rows,
          (person) => person.id,
          (person) =>
            people.compact ? html`<li class="line" data-person=${person.id}>${person.line}</li>` : this.#person(person),
        )}
      </ul>`;
  }
}
