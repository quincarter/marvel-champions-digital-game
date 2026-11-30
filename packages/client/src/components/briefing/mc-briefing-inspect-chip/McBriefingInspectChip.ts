import { html, type PropertyDeclarations } from "lit";
import { BriefingInspectPress } from "../shared/BriefingInspectPress.js";
import { McBriefingInspectChipStyles } from "./mc-briefing-inspect-chip.styles.js";

/**
 * # Briefing inspect chip
 * A quiet full-size button that opens one card in Inspect: the "Inspect" chip on a mission row, a carried-in card name. A tap
 * or a hold (the pad Inspect) raises `mc-pressed` with `{ type: "inspect", cardId, name }`, which the owning section turns
 * into `mc-briefing`. It answers nothing. Its focus stop is the `stop` it is given.
 *
 * @element mc-briefing-inspect-chip
 * @attr label - The words, already translated (a card name keeps its case).
 * @prop card - The card it opens.
 * @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
 */
export class McBriefingInspectChip extends BriefingInspectPress {
  static override styles = [McBriefingInspectChipStyles];

  static override properties: PropertyDeclarations = {
    ...BriefingInspectPress.properties,
    label: { type: String },
  };

  declare label: string;

  constructor() {
    super();
    this.label = "";
  }

  override render() {
    return html`<span class="chip">${this.label}</span>`;
  }
}
