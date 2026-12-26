import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { glyphLabelShift, ThemeStyles } from "@mc/ui";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import { EntranceController } from "../../campaign/shared/entrance.controller.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";
import { McMissionCardStyles } from "./mc-mission-card.styles.js";
import type {
  MissionCardDetail,
  MissionCardModel,
  MissionCardPoint,
  MissionCardStory,
} from "./mc-mission-card.types.js";

/** The last point's delay (440 + 6 x 80) plus its 240ms, and a little. */
const ENTRANCE_MS = 1180;

/** Whether the open view of a point says anything its lead does not. */
const hasMore = (point: MissionCardPoint): boolean =>
  point.items.length > 0 || !!point.page || (point.text !== "" && point.text !== point.lead);

/**
 * # Mission card
 * What this mission does that a normal game does not (#1681), shown as a campaign battle opens: the mission's name and a
 * heading, one line of story (a speech bubble, or the narrator's yellow caption box), a short point for each difference,
 * and a footer that never scrolls. It fills the box its host gives it (`height: 100%`) and lays itself out by that box.
 *
 * The entrance plays once a session for each mission; opening the points or any other change never replays it.
 *
 * @element mc-mission-card
 * @prop model - `MissionCardModel`; null draws nothing.
 * @prop reducedMotion - The app's own reduced-motion setting (the system's is read too): no entrance.
 * @fires mc-mission-card - `{ type: "more" | "guide" | "close" }`.
 */
export class McMissionCard extends LitElement {
  static override styles = [ThemeStyles, EntranceStyles, McMissionCardStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    reducedMotion: { type: Boolean, attribute: "reduced-motion" },
  };

  declare model: MissionCardModel | null;
  declare reducedMotion: boolean;

  readonly #entrance = new EntranceController(this, { durationMs: ENTRANCE_MS });

  constructor() {
    super();
    this.model = null;
    this.reducedMotion = false;
  }

  /** The scrolling part, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  protected override willUpdate(): void {
    const mission = this.model?.mission;
    if (mission !== undefined)
      this.#entrance.play(this.reducedMotion, `mission-card:${mission}`, { name: mission || "mission" });
  }

  #press(type: MissionCardDetail["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.dispatchEvent(
        new CustomEvent<MissionCardDetail>("mc-mission-card", { detail: { type }, bubbles: true, composed: true }),
      );
    };
  }

  readonly #more = this.#press("more");
  readonly #guide = this.#press("guide");
  readonly #close = this.#press("close");

  override render() {
    const model = this.model;
    if (!model) return nothing;
    // Keyed by the mission: a new one starts at the top, with new nodes to bring in.
    return keyed(
      model.mission,
      html`<section class="frame" aria-labelledby="heading">
        <header>
          <p class="mission">${model.mission}</p>
          <h2 id="heading" class="display">${model.heading}</h2>
        </header>
        <div class="scroller">
          ${model.story ? this.#story(model.story) : nothing}
          <ul class="points mc-enter-rows">
            ${model.points.map((point) => this.#point(point, model.open))}
          </ul>
        </div>
        ${this.#footer(model)}
      </section>`,
    );
  }

  #story(story: MissionCardStory) {
    const words = story.meaning ? `${story.text} (${story.meaning})` : story.text;
    return html`<div class="story">
      ${
        story.speaker === null
          ? html`<p class="caption">${words}</p>`
          : html`<mc-briefing-speech-bubble
              tail="up"
              .speaker=${story.speaker}
              .text=${words}
            ></mc-briefing-speech-bubble>`
      }
      ${
        story.note
          ? html`<p class="note">
              ${story.note}${story.citation ? html` <span class="citation">${story.citation}</span>` : nothing}
            </p>`
          : nothing
      }
    </div>`;
  }

  #point(point: MissionCardPoint, open: boolean) {
    return html`<li data-point=${point.id}>
      <h3>${point.title}</h3>
      ${
        open
          ? html`<p>${point.text}${point.page ? html` <span class="page">${point.page}</span>` : nothing}</p>
              ${
                point.items.length > 0
                  ? html`<ul class="items">
                      ${point.items.map((item) => html`<li>${item}</li>`)}
                    </ul>`
                  : nothing
              }`
          : html`<p>${point.lead}</p>`
      }
    </li>`;
  }

  #footer(model: MissionCardModel) {
    const glyph = model.closeGlyph;
    return html`<footer>
      ${
        model.points.some(hasMore)
          ? html`<mc-button
              class="more"
              wrap
              data-stop="more"
              .expanded=${model.open}
              .label=${model.labels.more}
              @mc-press=${this.#more}
            ></mc-button>`
          : nothing
      }
      <mc-button class="guide" wrap data-stop="guide" .label=${model.labels.guide} @mc-press=${this.#guide}></mc-button>
      <div class="close-wrap">
        <mc-button
          class="close"
          kind="primary"
          wrap
          data-stop="close"
          style=${`--mc-label-shift:${glyphLabelShift(glyph ?? undefined)}px`}
          ?still=${glyph?.still ?? false}
          .label=${model.labels.close}
          @mc-press=${this.#close}
        ></mc-button>
        <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
      </div>
    </footer>`;
  }
}
