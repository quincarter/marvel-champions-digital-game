import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { EntranceController } from "../../campaign/shared/entrance.controller.js";
import { withGlyph } from "../../media-setup/media-glyph.js";
import { LOST_ISSUE_FEATURE } from "../lost-issue.feature.js";
import type { LostIssueButton, LostIssueEvent, LostIssueModel } from "../lost-issue.types.js";
import { McLostIssueStyles } from "./mc-lost-issue.styles.js";

/** The tear opens this long after the table starts to go grey, or as soon as there is a model to show, if later. */
const TEAR_AT_MS = 380;
/** From the tear's start to the last choice in its place. */
const TEAR_TO_END_MS = 1170;

/**
 * # Lost issue
 * A campaign issue is lost on the table (#659): the table under it goes grey and dark, a hole with torn paper edges
 * opens in it with the villain looking through, the villain's bubble pops, and the ways on rise in. It goes over the
 * whole table and greys whatever is behind it, so it has no ground of its own. With no `model` yet the table is only
 * grey.
 *
 * Every button is a focus stop named after what it says (`LostIssueEvent`). Nothing can be pressed before it is in
 * place: a press while it opens only ends the opening.
 *
 * @element mc-lost-issue
 * @prop model - `LostIssueModel`, or null while the loss is being logged.
 * @prop note - One line at the foot, set by `say`: the logging takes long, or a screen could not open.
 * @attr still - Nothing moves (the Reduced motion setting; the system's own does the same).
 * @attr leaving - It fades out to the dark, with the table.
 * @attr entering - While the tear opens, set by the entrance.
 * @fires mc-lost-issue - `LostIssueEvent`.
 * @fires mc-lost-issue-bubble - The villain's bubble starts to pop.
 * @fires mc-lost-issue-rendered - The opening is over: everything is in its place.
 */
export class McLostIssue extends LitElement {
  static override styles = [ThemeStyles, McLostIssueStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    note: { attribute: false },
    still: { type: Boolean, reflect: true },
    leaving: { type: Boolean, reflect: true },
  };

  declare model: LostIssueModel | null;
  declare note: string;
  declare still: boolean;
  declare leaving: boolean;
  #greyFrom = 0;
  readonly #relay = new FeatureRelay<LostIssueEvent>(this, LOST_ISSUE_FEATURE);
  readonly #entrance = new EntranceController(this, {
    durationMs: TEAR_AT_MS + TEAR_TO_END_MS,
    onDone: () => this.dispatchEvent(new Event("mc-lost-issue-rendered")),
  });

  constructor() {
    super();
    this.model = null;
    this.note = "";
    this.still = false;
    this.leaving = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#greyFrom = performance.now();
  }

  /** Still opening, or the press that ended the opening is still down: no control takes a key or pad press yet. */
  get covered(): boolean {
    return !this.model || this.#entrance.holdsPress;
  }

  /** Says one line at the foot of the page, or nothing. */
  say(note: string): void {
    this.note = note;
  }

  /** The right stick: the ways on, where they do not all fit. */
  scrollByPx(dy: number): void {
    this.renderRoot.querySelector(".ways")?.scrollBy({ top: dy });
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model") || !this.model || changed.get("model")) return;
    const wait = Math.max(0, TEAR_AT_MS - (performance.now() - this.#greyFrom));
    this.style.setProperty("--tear-at", `${Math.round(wait)}ms`);
    // Before the render, so its first frame is already the opening's.
    this.#entrance.play(this.still, undefined, { name: "", durationMs: wait + TEAR_TO_END_MS });
  }

  #say(type: LostIssueEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  #button(button: LostIssueButton) {
    return html`<mc-button
      kind="onInk"
      plain
      data-stop=${button.type}
      .label=${button.label}
      @mc-press=${this.#say(button.type)}
    ></mc-button>`;
  }

  #row(name: string, buttons: readonly LostIssueButton[]) {
    if (buttons.length === 0) return nothing;
    return html`<div class="row ${name}">
      ${repeat(
        buttons,
        (button) => button.type,
        (button) => this.#button(button),
      )}
    </div>`;
  }

  override render() {
    const m = this.model;
    return html`<div class="grey"></div>
      ${
        m
          ? html`<div class="page" role="dialog" aria-modal="true" aria-labelledby="title">
              <div class="hole">
                <div class="edge torn"></div>
                <div class="villain torn">
                  <mc-picture-tile .picture=${m.picture} .frame=${0} ground="ink"></mc-picture-tile>
                </div>
                ${
                  m.taunt
                    ? html`<p
                        class="bubble"
                        @animationstart=${() => this.dispatchEvent(new Event("mc-lost-issue-bubble"))}
                      >
                        <b>${m.speaker}</b>
                        <span>${m.taunt}</span>
                      </p>`
                    : nothing
                }
              </div>
              <div class="ways">
                <h1 id="title">${m.headline}</h1>
                <p class="says">${m.kept} <span class="next">${m.next}</span></p>
                ${
                  m.gone.length > 0
                    ? html`<ul class="gone">
                        ${m.gone.map((line) => html`<li>${line}</li>`)}
                      </ul>`
                    : nothing
                }
                ${withGlyph(
                  m.glyph,
                  html`<mc-button
                    kind="primary"
                    display
                    data-stop=${m.primary.type}
                    .label=${m.primary.label.toLocaleUpperCase()}
                    @mc-press=${this.#say(m.primary.type)}
                  ></mc-button>`,
                )}
                ${this.#row("pair", m.pair)}${this.#row("more", m.more)}
              </div>
            </div>`
          : nothing
      }
      <p class="note" role="status">${this.note}</p>`;
  }
}
