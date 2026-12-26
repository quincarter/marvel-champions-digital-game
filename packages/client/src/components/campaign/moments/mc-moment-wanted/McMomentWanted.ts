import { html, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { WantedMomentModel, WantedPoster } from "../../../../view/campaign-moment/briefing-moment.types.js";
import { McMomentElement } from "../moment-element.js";
import { MomentStyles } from "../moment.styles.js";
import { McMomentWantedStyles } from "./mc-moment-wanted.styles.js";

/** One poster's whole turn (delay and movement), and the latest the last turn may start after the first. */
const ONE_TURN_MS = 1200;
const LAST_TURN_MS = 1700;

/**
 * # Campaign moment: the wanted wall
 * Mutant Genesis (#1682): a brick wall with a poster for every mutant the campaign log tracks and the run's own heroes in
 * the middle, each stamped as the log has them. A stamp new since the last mission lands with a thump; a mutant freed gets
 * the old sheet torn away. The heading, the counts and the picture's label say it all without the picture. A press, a
 * key or less motion shows the end at once.
 *
 * @element mc-moment-wanted
 * @prop model - `WantedMomentModel`.
 * @attr entering - While the stamps land, set by the entrance.
 */
export class McMomentWanted extends McMomentElement<WantedMomentModel> {
  static override styles = [EntranceStyles, MomentStyles, McMomentWantedStyles];

  /** Only the posters with news take turns, so one late poster does not wait and nine all finish in time. */
  #turns(): { readonly count: number; readonly stepMs: number } {
    const count = this.model?.posters.filter((poster) => poster.news !== null).length ?? 0;
    return { count, stepMs: count > 1 ? Math.min(260, Math.floor(LAST_TURN_MS / (count - 1))) : 0 };
  }

  protected override get runsMs(): number {
    const { count, stepMs } = this.#turns();
    return count === 0 ? 0 : ONE_TURN_MS + (count - 1) * stepMs;
  }

  #poster(poster: WantedPoster, turn: number) {
    return html`<div
      class="poster"
      data-id=${poster.id}
      data-state=${poster.state}
      data-news=${poster.news ?? nothing}
      style=${styleMap(turn < 0 ? {} : { "--i": String(turn) })}
    >
      <div class="photo">
        <mc-picture-tile class="card" card-id=${poster.id} .picture=${poster.picture} .frame=${0}></mc-picture-tile>
      </div>
      <span class="name">${poster.name}</span>
      <span class="stamp">${poster.stamp}</span>
      ${
        poster.news === "torn"
          ? html`<span class="scrap"></span
              ><span class="sheet"><span class="half"></span><span class="half"></span></span>`
          : nothing
      }
    </div>`;
  }

  #heroes(m: WantedMomentModel) {
    return html`<div class="poster team">
      <div class="faces" data-count=${m.heroes.length}>
        ${m.heroes.map((hero) =>
          hero.face
            ? html`<mc-picture-tile
                class="face"
                card-id=${hero.cardId}
                .picture=${hero.face}
                .frame=${0}
              ></mc-picture-tile>`
            : html`<span class="face initial">${hero.name.charAt(0)}</span>`,
        )}
      </div>
      <span class="name">${m.heroesLabel}</span>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const half = Math.ceil(m.posters.length / 2);
    const news = m.posters.filter((poster) => poster.news !== null);
    const poster = (one: WantedPoster) => this.#poster(one, news.indexOf(one));
    return html`<section
      class="frame"
      aria-labelledby="heading"
      style=${styleMap({ "--step": `${this.#turns().stepMs}ms` })}
    >
      <header>
        <h2 id="heading">${m.heading.toLocaleUpperCase()}</h2>
        <p class="summary">${m.summary}</p>
      </header>
      <div class="wall" role="img" aria-label=${m.pictureLabel}>
        ${m.posters.slice(0, half).map(poster)} ${this.#heroes(m)} ${m.posters.slice(half).map(poster)}
      </div>
      <div class="notes">${m.notes.map((note) => html`<p class="note">${note}</p>`)}</div>
    </section>`;
  }
}
