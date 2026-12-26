import { html, nothing } from "lit";
import { markTemplate } from "../../mc-campaign-mark/mark-template.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import { McMomentElement } from "../moment-element.js";
import { MomentStyles } from "../moment.styles.js";
import type { FrontPageMomentModel, FrontPageStory } from "../../../../view/campaign-moment/moment.types.js";
import { McMomentFrontPageStyles } from "./mc-moment-front-page.styles.js";

/**
 * # Campaign moment: the front page
 * Fear No Evil's case just closed (#1682) as the Daily Bugle prints it: masthead, headline, the run's first hero still
 * standing in newsprint and the earlier cases as side stories. The paper spins in, the headline slams, the picture
 * develops. A press, a key or less motion shows the printed page at once.
 *
 * @element mc-moment-front-page
 * @prop model - `FrontPageMomentModel`.
 * @attr compact - A small front page for a column that shares the screen (the Finale): a small masthead and picture, the
 *   earlier cases as their names and stamps, their sentences kept for a screen reader.
 * @attr entering - While the page prints, set by the entrance.
 */
export class McMomentFrontPage extends McMomentElement<FrontPageMomentModel> {
  static override styles = [EntranceStyles, MomentStyles, McMomentFrontPageStyles];

  static override entranceMs = 2200;

  #story(story: FrontPageStory) {
    return html`<li>
      <h4>${story.title}</h4>
      <p>${markTemplate(story.mark)} <span class="text">${story.text}</span></p>
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section aria-label=${m.heading}>
      <article class="paper">
        <header>
          <span class="flash">${m.flash}</span>
          <h2>${m.masthead}</h2>
          <p class="edition">${m.edition}</p>
        </header>
        <h3 class="headline">${m.headline}</h3>
        <div class="body" ?data-bare=${m.stories.length === 0}>
          <figure>
            <div class="photo" role="img" aria-label=${m.photoLabel}>
              ${
                m.hero.face
                  ? html`<mc-picture-tile
                      card-id=${m.hero.cardId}
                      .picture=${m.hero.face}
                      .frame=${0}
                    ></mc-picture-tile>`
                  : html`<span class="initial">${m.hero.name.charAt(0)}</span>`
              }
            </div>
            <figcaption>${m.caption}</figcaption>
          </figure>
          <p class="deck">${m.deck}</p>
          ${
            m.stories.length > 0
              ? html`<div class="stories">
                  <p class="stories-title">${m.storiesTitle}</p>
                  <ul class="mc-enter-rows">
                    ${m.stories.map((story) => this.#story(story))}
                  </ul>
                </div>`
              : nothing
          }
          ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
        </div>
      </article>
    </section>`;
  }
}
