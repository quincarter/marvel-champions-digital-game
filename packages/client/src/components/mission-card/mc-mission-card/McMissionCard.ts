import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { glyphLabelShift, ThemeStyles } from "@mc/ui";
import "../../briefing/mc-briefing-card-thumb/mc-briefing-card-thumb.js";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import { EntranceController } from "../../campaign/shared/entrance.controller.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";
import { McMissionCardStyles } from "./mc-mission-card.styles.js";
import type {
  MissionCardDetail,
  MissionCardModel,
  MissionCardPoint,
  MissionCardStory,
  MissionCardThumb,
} from "./mc-mission-card.types.js";

/** The last point's delay (440 + 6 x 80) plus its 240ms, and a little. */
const ENTRANCE_MS = 1180;

/**
 * # Mission card
 * What this mission does that a normal game does not (#1681), shown as a campaign battle opens: the mission's name and a
 * heading, one line of story (a speech bubble, or the narrator's yellow caption box), a point for each difference in full,
 * and a footer that never scrolls. It fills the box its host gives it (`height: 100%`) and lays itself out by that box.
 *
 * `look="sheet"` is the designed panel: the heading first with the issue under it, white rule cards under amber edges, the
 * cards in play as pictures where there is room, sliding in from the side (from below with `edge="bottom"`). Each picture
 * is a focus stop that opens Inspect and carries
 * `data-card-id` for the host's hover popover.
 *
 * The entrance plays once a session for each mission; no other change replays it.
 *
 * @element mc-mission-card
 * @prop model - `MissionCardModel`; null draws nothing.
 * @prop look - `""` the page of the comic, or `"sheet"` (reflected).
 * @prop edge - `""`, or `"bottom"` where the sheet fills the width of the screen (reflected).
 * @prop reducedMotion - The app's own reduced-motion setting (the system's is read too): no entrance.
 * @fires mc-mission-card - `{ type: "guide" | "close" }`.
 * @fires mc-pressed - From a pictured card, with the inspect detail.
 */
export class McMissionCard extends LitElement {
  static override styles = [ThemeStyles, EntranceStyles, McMissionCardStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    reducedMotion: { type: Boolean, attribute: "reduced-motion" },
    look: { type: String, reflect: true },
    edge: { type: String, reflect: true },
  };

  declare model: MissionCardModel | null;
  declare reducedMotion: boolean;
  declare look: "" | "sheet";
  declare edge: "" | "bottom";

  readonly #entrance = new EntranceController(this, { durationMs: ENTRANCE_MS });

  constructor() {
    super();
    this.model = null;
    this.reducedMotion = false;
    this.look = "";
    this.edge = "";
  }

  /** The scrolling part, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  protected override willUpdate(): void {
    const id = this.model?.id;
    if (id !== undefined) this.#entrance.play(this.reducedMotion, `mission-card:${id}`, { name: id || "mission" });
  }

  #press(type: MissionCardDetail["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.dispatchEvent(
        new CustomEvent<MissionCardDetail>("mc-mission-card", { detail: { type }, bubbles: true, composed: true }),
      );
    };
  }

  readonly #guide = this.#press("guide");
  readonly #close = this.#press("close");

  override render() {
    const model = this.model;
    if (!model) return nothing;
    // Keyed by the mission: a new one starts at the top, with new nodes to bring in.
    return keyed(
      model.id,
      html`<section class="frame" aria-labelledby="heading">
        <header>
          <p class="mission">
            ${this.look === "sheet" && model.issue ? `${model.issue}, ${model.mission}` : model.mission}
          </p>
          <h2 id="heading" class="display">${model.heading}</h2>
        </header>
        <div class="scroller">
          ${model.story ? this.#story(model.story) : nothing}
          <ul class="points mc-enter-rows">
            ${model.points.map((point) => this.#point(point))}
          </ul>
          ${this.look === "sheet" && model.cards?.length ? this.#cards(model.cards) : nothing}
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

  #cards(cards: readonly MissionCardThumb[]) {
    return html`<div class="cards">
      ${cards.map(
        (card) =>
          html`<mc-briefing-card-thumb
            data-card-id=${card.cardId}
            aria-label=${card.name}
            shape=${card.wide ? "landscape" : "portrait"}
            .stop=${`card:${card.cardId}`}
            .card=${{ cardId: card.cardId, name: card.name, face: card.face }}
            .picture=${card.picture}
          ></mc-briefing-card-thumb>`,
      )}
    </div>`;
  }

  #point(point: MissionCardPoint) {
    return html`<li data-point=${point.id}>
      <h3>${point.title}</h3>
      <p>${point.text}${point.page ? html` <span class="page">${point.page}</span>` : nothing}</p>
      ${
        point.items.length > 0
          ? html`<ul class="items">
              ${point.items.map((item) => html`<li>${item}</li>`)}
            </ul>`
          : nothing
      }
    </li>`;
  }

  #footer(model: MissionCardModel) {
    const glyph = model.closeGlyph;
    return html`<footer>
      <mc-button class="guide" wrap data-stop="guide" .label=${model.labels.guide} @mc-press=${this.#guide}></mc-button>
      <div class="close-wrap">
        <mc-button
          class="close"
          kind="primary"
          ?display=${this.look === "sheet"}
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
