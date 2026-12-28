import "@mc/ui";
import { ThemeStyles, type McSegmentOption, type PressEvent } from "@mc/ui";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type { CardLanguage } from "../../../art/card-language.js";
import { appSession } from "../../../session.js";
import { layoutOptionsOf } from "../../../settings.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import type { LayoutOptionsElement } from "../../table-layout.js";
import { CARD_WORDS } from "../card-words.js";
import { CHARACTER_CARDS, characterCardsOf, LAYOUT_ID, withCharacterCards } from "../face-off-card.js";
import { McFaceOffOptionsStyles } from "./mc-face-off-options.styles.js";

/**
 * # Face-off options
 * What this layout adds under the layout tiles (Table view and Settings): whether the hero's and the villain's own
 * cards are shown, tucked or hidden. It reads and writes the app's settings itself (`face-off-card.ts`), so a change is
 * on the live table at once.
 *
 * @element mc-face-off-options
 * @prop language - The app's language.
 * @attr stop-prefix - Before each focus stop's key.
 */
export class McFaceOffOptions extends LitElement implements LayoutOptionsElement {
  static override styles = [ThemeStyles, McFaceOffOptionsStyles];

  static override properties: PropertyDeclarations = {
    language: { type: String },
    stopPrefix: { type: String, attribute: "stop-prefix" },
  };

  declare language: CardLanguage;
  declare stopPrefix: string;
  #stop: (() => void) | null = null;

  constructor() {
    super();
    this.language = "en";
    this.stopPrefix = "";
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#stop = onSyncApplied(() => this.requestUpdate());
  }

  override disconnectedCallback(): void {
    this.#stop?.();
    this.#stop = null;
    super.disconnectedCallback();
  }

  #pressed = (event: PressEvent): void => {
    // Ours alone: the screen around has presses of its own.
    event.stopPropagation();
    const choice = CHARACTER_CARDS.find((one) => one === event.detail.action);
    if (!choice) return;
    const session = appSession();
    session.settings = withCharacterCards(session.settings, choice);
    this.requestUpdate();
  };

  override render() {
    const words = CARD_WORDS[this.language];
    const chosen = characterCardsOf(layoutOptionsOf(appSession().settings, LAYOUT_ID));
    const cells: McSegmentOption[] = CHARACTER_CARDS.map((value) => ({
      stop: `${this.stopPrefix}cards-${value}`,
      label: words[value],
      selected: value === chosen,
      action: value,
    }));
    return html`<mc-segments
      page
      heading=${words.heading}
      detail=${words.detail}
      .options=${cells}
      @mc-pressed=${this.#pressed}
    ></mc-segments>`;
  }
}
