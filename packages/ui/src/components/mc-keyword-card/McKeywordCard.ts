import { watchCard } from "../../shared/card-events.js";
import { McPress } from "../../shared/press/McPress.js";
import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import type { KeywordCardInput, KeywordCardTone } from "./mc-keyword-card.types.js";
import { McKeywordCardStyles } from "./mc-keyword-card.styles.js";

/**
 * # Keyword card
 * One bordered keyword or status card (the Rules reference pane, a card's Inspect): the term, its definition, and "On <card>." for the first
 * card that carries it. A status (Stunned, Confused, Tough) is a filled card in its own colour with paper text, the term
 * always the plain word, never colour alone. The card is the control: a tap opens Rules reference on this term. A mouse
 * over the card's name raises the card hover (`watchCard`), and a hold on it Inspects the card.
 *
 * @element mc-keyword-card
 * @prop keyword - The card (`KeywordCardInput`).
 * @attr tone - plain | stunned | confused | tough | weakened | empowered (reflected from the keyword).
 * @fires mc-pressed - `PressDetail`, with `{ type: "keyword", id }` as its action.
 */
export class McKeywordCard extends McPress {
  static override styles = McKeywordCardStyles;

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    keyword: { attribute: false },
    tone: { type: String, reflect: true },
  };

  declare keyword: KeywordCardInput | null;
  declare tone: KeywordCardTone;
  #watched: HTMLElement | null = null;
  #unwatch: (() => void) | null = null;

  constructor() {
    super();
    this.keyword = null;
    this.tone = "plain";
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("keyword")) return;
    const keyword = this.keyword;
    this.stop = keyword ? `keyword:${keyword.id}` : "";
    this.action = keyword ? { type: "keyword", id: keyword.id } : null;
    this.tone = keyword?.tone ?? "plain";
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const tail = this.renderRoot.querySelector<HTMLElement>(".tail");
    if (tail === this.#watched) return;
    this.#unwatch?.();
    this.#watched = tail;
    this.#unwatch = tail
      ? watchCard(tail, () => {
          const id = this.keyword?.tail?.cardId;
          return id ? { cardId: id } : null;
        })
      : null;
  }

  override disconnectedCallback(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#watched = null;
    super.disconnectedCallback();
  }

  override render() {
    const keyword = this.keyword;
    if (!keyword) return nothing;
    const glyph = keyword.glyph ? html`<span class="glyph" aria-hidden="true">${keyword.glyph}</span>` : nothing;
    return html`<div class="card">
      <h4 class="term">${glyph}${keyword.term}</h4>
      <p class="definition">${keyword.definition}</p>
      ${keyword.tail ? html`<span class="tail">${keyword.tail.text}</span>` : nothing}
    </div>`;
  }
}
