import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type HintGlyph, type PictureSource } from "@mc/ui";
import { McCampaignPageStyles } from "./mc-campaign-page.styles.js";

/** The event the frame's Back raises (the top bar's Back); the screen turns it into its own action. */
export const CAMPAIGN_BACK_EVENT = "mc-campaign-back";

/**
 * # Campaign page
 * The frame every campaign screen sits in: the box art faded across the page, the ink top bar (Back, the title, a caption at the
 * right), a default slot for the screen's own content and a slot for its action bar. It decides nothing about what the content is
 * or does; the screen composes its own sections into the slots.
 *
 * It knows no scrolling and no layout inside the content: `--bar-height` and `--action-height` set on it (or an ancestor) size the
 * bar and the action slot, and the content slot takes the rest of the column. `background` lists the parts a modal makes inert.
 *
 * @element mc-campaign-page
 * @prop art - The page art (`PictureSource`), or null for none; drawn faded (`--campaign-art-opacity`, 0.12).
 * @attr heading - The title in the bar, already translated.
 * @attr right - The small caption at the bar's right edge.
 * @attr back-name - What a screen reader says for a bare arrow ("◂"); the label otherwise.
 * @attr back-label - The Back button's word ("◂" on a phone); no Back when empty.
 * @prop backGlyph - The Back button's glyph (`HintGlyph`), or null.
 * @attr compact - The phone bar.
 * @slot - The screen's content.
 * @slot actions - The screen's action bar.
 * @slot end - What sits at the top bar's right end (a stamp, a counter); it keeps its own width.
 * @slot overlay - Something over everything (a modal chooser); not part of `background`.
 * @fires mc-campaign-back - A tap on Back.
 */
export class McCampaignPage extends LitElement {
  static override styles = [ThemeStyles, McCampaignPageStyles];

  static override properties: PropertyDeclarations = {
    art: { attribute: false },
    heading: { type: String },
    right: { type: String },
    backLabel: { type: String, attribute: "back-label" },
    backName: { type: String, attribute: "back-name" },
    backGlyph: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare art: PictureSource | null;
  declare heading: string;
  declare right: string;
  declare backLabel: string;
  declare backName: string;
  declare backGlyph: HintGlyph | null;
  declare compact: boolean;

  constructor() {
    super();
    this.art = null;
    this.heading = "";
    this.right = "";
    this.backLabel = "";
    this.backName = "";
    this.backGlyph = null;
    this.compact = false;
  }

  /** The parts behind a modal (the bar, the content and the actions): a modal controller makes them inert while it is open. */
  get background(): HTMLElement[] {
    const root = this.renderRoot;
    return ["mc-top-bar", ".content", ".actions"]
      .map((selector) => root.querySelector<HTMLElement>(selector))
      .filter((part): part is HTMLElement => part !== null);
  }

  override render() {
    return html`${this.art ? html`<mc-picture-tile class="art" .picture=${this.art} .frame=${0}></mc-picture-tile>` : nothing}
      <mc-top-bar
        .heading=${this.heading}
        .right=${this.right}
        .backLabel=${this.backLabel}
        .backName=${this.backName}
        .backGlyph=${this.backGlyph}
        ?compact=${this.compact}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.dispatchEvent(new CustomEvent(CAMPAIGN_BACK_EVENT, { bubbles: true, composed: true }));
        }}
      >
        <slot name="end" slot="end"></slot>
      </mc-top-bar>
      <div class="content"><slot></slot></div>
      <div class="actions"><slot name="actions"></slot></div>
      <slot name="overlay"></slot>`;
  }
}
