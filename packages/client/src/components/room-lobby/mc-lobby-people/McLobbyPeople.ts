import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { svgOpTemplate } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import type { PlayPlatform } from "../../../platform/play-platform.js";
import { playPlatformMarkOf } from "../../../view/play-platform-mark.js";
import { PLATFORM_ICON_VIEWBOX, playPlatformSvgOps } from "../../../view/play-platform-svg.js";
import { lobbyButtons } from "../lobby-button-row.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import type { LobbyEvent } from "../room-lobby.types.js";
import { McLobbyPeopleStyles } from "./mc-lobby-people.styles.js";
import type { LobbyPeopleModel, LobbyPersonModel } from "./mc-lobby-people.types.js";

/**
 * # Lobby people
 * Who is in the room: the heading, then a card per person (name, a boxed role in capitals, the device as words beside its
 * small platform icon, and the seats and build note), or with `compact` one line each (the Epic and Competitive panels).
 * The icon never stands alone: the device words are always beside it. The host's Remove button (`remove`, a room that
 * offers it) sits on a person's card, or beside their line when compact.
 *
 * @element mc-lobby-people
 * @prop model - The people (`LobbyPeopleModel`); null draws nothing.
 * @fires mc-pressed - From a Remove button (the relay raises the `mc-room-lobby` event).
 */
export class McLobbyPeople extends LitElement {
  static override styles = [McLobbyPeopleStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LobbyPeopleModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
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

  #remove(person: LobbyPersonModel) {
    return person.remove ? html`<div class="remove">${lobbyButtons([person.remove])}</div>` : nothing;
  }

  #line(person: LobbyPersonModel) {
    const remove = this.#remove(person);
    return html`<li class="line" data-person=${person.id}>${person.line}${remove}</li>`;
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
      ${this.#remove(person)}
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
          (person) => (people.compact ? this.#line(person) : this.#person(person)),
        )}
      </ul>`;
  }
}
