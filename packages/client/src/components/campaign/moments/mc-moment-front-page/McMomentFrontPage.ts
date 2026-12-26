import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { markTemplate } from "../../mc-campaign-mark/mark-template.js";
import { EntranceController } from "../../shared/entrance.controller.js";
import { EntranceStyles } from "../../shared/entrance.styles.js";
import type { FrontPageMomentModel, FrontPageStory } from "../../../../view/campaign-moment/moment.types.js";
import { McMomentFrontPageStyles } from "./mc-moment-front-page.styles.js";

/**
 * # Campaign moment: the front page
 * Fear No Evil's case just closed (#1682) as the Daily Bugle prints it: masthead, headline, the run's lead hero in
 * newsprint and the earlier cases as side stories. The paper spins in, the headline slams, the picture develops. A
 * press, a key or less motion shows the printed page at once.
 *
 * @element mc-moment-front-page
 * @prop model - `FrontPageMomentModel`.
 * @attr entering - While the page prints, set by the entrance.
 */
export class McMomentFrontPage extends LitElement {
  static override styles = [EntranceStyles, McMomentFrontPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: FrontPageMomentModel | null;

  readonly #entrance = new EntranceController(this, { durationMs: 2200 });

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(): void {
    if (this.model) this.#entrance.play(this.model.reducedMotion, this.model.key);
  }

  #story(story: FrontPageStory) {
    return html`<li>
      <h4>${story.title}</h4>
      <p>${markTemplate(story.mark)} <span>${story.text}</span></p>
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
        <div class="lead">
          <figure>
            <div class="photo" role="img" aria-label=${m.photoLabel}>
              ${
                m.hero.face
                  ? html`<mc-picture-tile .picture=${m.hero.face} .frame=${0}></mc-picture-tile>`
                  : html`<span class="initial">${m.hero.name.charAt(0)}</span>`
              }
            </div>
            <figcaption>${m.caption}</figcaption>
          </figure>
          <p class="deck">${m.deck}</p>
        </div>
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
      </article>
    </section>`;
  }
}
