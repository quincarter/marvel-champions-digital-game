import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../mc-inspect-notice/mc-inspect-notice.js";
import "../mc-inspect-chips/mc-inspect-chips.js";
import "../mc-inspect-history/mc-inspect-history.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type InspectEventDetail } from "../shared/inspect-events.types.js";
import { INSPECT_FEATURE } from "../shared/inspect-events.feature.js";
import type { InspectIconInput, InspectSectionsInput } from "../shared/inspect.types.js";
import { McInspectSectionsStyles } from "./mc-inspect-sections.styles.js";

const toneOf = (tone: "yes" | "no" | "plain" | undefined): "yes" | "red" | "plain" =>
  tone === "yes" ? "yes" : tone === "plain" ? "plain" : "red";

/** An icon's stop: its glossary entry, numbered from the second one on where a card shows two of the same kind. */
function iconStopOf(entries: readonly InspectIconInput[], at: number): string {
  const { glossaryId } = entries[at]!;
  const before = entries.slice(0, at).filter((entry) => entry.glossaryId === glossaryId).length;
  return before === 0 ? `chip:keyword:${glossaryId}` : `chip:keyword:${glossaryId}:${before + 1}`;
}

/**
 * # Inspect sections
 * What Rules & state and the phone sheet's body both list under the card's own words, in the order they read: the Team-Up
 * and campaign callouts, "Right now" (green when it can be done, red when it cannot), the lines under it ("Can hit",
 * "Not Rhino"), "Words to know", "Cards that matter here", the per player cost, "How this works", timing, the notes
 * (damage, threat, counters, hit points ...), the rows of chips, the keyword definitions, "Your play", the card's history,
 * or a line saying there is nothing. `ground` says whether it sits on ink or paper, so the words take the right colour.
 * Every press inside (a keyword, a card chip, the campaign link) is relayed as the one `mc-inspect-page` event.
 *
 * @element mc-inspect-sections
 * @prop input - `InspectSectionsInput`.
 * @attr ground - ink | paper (reflected from the input).
 * @cssprop --inspect-gap - The space between sections (16px; the sheet sets 11px).
 * @fires mc-inspect-page - `{ type: "keyword" | "card" | "rules" }`.
 */
export class McInspectSections extends LitElement {
  static override styles = McInspectSectionsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    ground: { type: String, reflect: true },
  };

  declare input: InspectSectionsInput | null;
  declare ground: "ink" | "paper";
  readonly #relay = new FeatureRelay<InspectEventDetail>(this, INSPECT_FEATURE);

  constructor() {
    super();
    this.input = null;
    this.ground = "ink";
    void this.#relay;
  }

  protected override willUpdate(): void {
    if (this.input) this.ground = this.input.ground;
  }

  #icons(s: InspectSectionsInput) {
    return html`${
      s.icons && s.icons.entries.length > 0
        ? html`<section>
            <h4 class="label">${s.icons.heading}</h4>
            <div class="icons">
              ${s.icons.entries.map(
                (entry, at, all) =>
                  html`<div class=${entry.applies === null ? "icon" : `icon ${entry.applies ? "counts" : "idle"}`}>
                    <div class="icon-head">
                      <span class="glyph" aria-hidden="true">${entry.glyph}</span>
                      <mc-chip
                        link
                        class="icon-name"
                        data-stop=${iconStopOf(all, at)}
                        .label=${entry.label}
                        .action=${{ type: "keyword", id: entry.glossaryId }}
                      ></mc-chip>
                    </div>
                    <p class="icon-def">${entry.definition}</p>
                    ${entry.note ? html`<p class="icon-note">${entry.note}</p>` : nothing}
                  </div>`,
              )}
            </div>
          </section>`
        : nothing
    }`;
  }

  override render() {
    const s = this.input;
    if (!s) return nothing;
    return html`${s.notices.map((notice) => html`<mc-inspect-notice .notice=${notice}></mc-inspect-notice>`)}
    ${
      s.rightNow
        ? html`<section>
            <h4 class="label">${s.rightNow.heading}</h4>
            <mc-inspect-notice
              .notice=${{ tone: toneOf(s.rightNow.tone), heading: null, text: s.rightNow.text, lines: [], link: null }}
            ></mc-inspect-notice>
          </section>`
        : nothing
    }
    ${
      s.lines && s.lines.length > 0
        ? html`<div class="facts">
            ${s.lines.map((line) => html`<p class="fact"><strong>${line.lead}</strong> ${line.text}</p>`)}
          </div>`
        : nothing
    }
    ${s.words ? html`<mc-inspect-chips class="words" .row=${s.words}></mc-inspect-chips>` : nothing}
    ${s.cardsHere ? html`<mc-inspect-chips class="cards-here" .row=${s.cardsHere}></mc-inspect-chips>` : nothing}
    ${
      s.perPlayer
        ? html`<section class="cost">
            <h4 class="label">${s.perPlayer.heading}</h4>
            <div class="cost-row">
              <span class="badge">${s.perPlayer.badge}</span>
              <span class="cost-words"
                ><strong>${s.perPlayer.rate}</strong>${
                  s.perPlayer.count ? html`<span class="meta">${s.perPlayer.count}</span>` : nothing
                }</span
              >
            </div>
          </section>`
        : nothing
    }
    ${
      s.howItWorks
        ? html`<section>
            <h4 class="label">${s.howItWorks.heading}</h4>
            <mc-inspect-notice
              .notice=${{ tone: "blue", heading: null, text: s.howItWorks.text, lines: [], link: null }}
            ></mc-inspect-notice>
          </section>`
        : nothing
    }
    ${
      s.timing
        ? html`<section>
            <h4 class="label">${s.timing.heading}</h4>
            ${s.timing.entries.map(
              (entry) =>
                html`<div class="timing">
                  <h5>${entry.title}</h5>
                  <p>${entry.text}</p>
                </div>`,
            )}
          </section>`
        : nothing
    }
    ${s.notes.map(
      (note) =>
        html`<section>
          ${note.title ? html`<h4 class="label">${note.title}</h4>` : nothing}
          <p class="note">${note.text}</p>
        </section>`,
    )}
    ${s.ground === "ink" ? this.#icons(s) : nothing}
    ${s.chipRows.map((row) => html`<mc-inspect-chips .row=${row}></mc-inspect-chips>`)}
    ${
      s.keywords
        ? html`<section>
            <h4 class="label">${s.keywords.heading}</h4>
            <div class="keywords">
              ${s.keywords.entries.map(
                (entry) =>
                  html`<mc-keyword-card
                    .keyword=${{ id: entry.id, term: entry.term, definition: entry.definition, tone: "plain", tail: null }}
                  ></mc-keyword-card>`,
              )}
            </div>
          </section>`
        : nothing
    }
    ${s.ground === "paper" ? this.#icons(s) : nothing}
    ${
      s.yourPlay
        ? html`<section>
            <h4 class="label">${s.yourPlay.heading}</h4>
            ${s.yourPlay.lines.map(
              (line) => html`<div class="play"><span>${line.label}</span><strong>${line.value}</strong></div>`,
            )}
          </section>`
        : nothing
    }
    ${
      s.about
        ? html`<section>
            <h4 class="label">${s.about.heading}</h4>
            ${s.about.lines.map(
              (line) => html`<div class="play"><span>${line.label}</span><strong>${line.value}</strong></div>`,
            )}
          </section>`
        : nothing
    }
    ${s.history ? html`<mc-inspect-history .history=${s.history}></mc-inspect-history>` : nothing}
    ${s.empty ? html`<p class="empty">${s.empty}</p>` : nothing}`;
  }
}
