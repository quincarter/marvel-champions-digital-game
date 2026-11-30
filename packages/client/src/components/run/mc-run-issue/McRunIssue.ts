import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import "../../campaign/mc-page-crop/mc-page-crop.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { RUN_FEATURE } from "../run.feature.js";
import type { RunEvent, RunIssueCardModel } from "../run.types.js";
import { McRunIssueStyles } from "./mc-run-issue.styles.js";

/**
 * # Run issue
 * One issue of the run, in the state it is in. Finished: the villain in grey (or its comic page in colour) over a paper footer with the
 * kicker, the title and the result, the whole card one press that opens the issue (`issue:<id>`) and, for a page-based box, a READ chip that
 * opens the comic reader (`read:<id>`). Current: on the ink ground with the red frame, in colour, with the villain's teaser in a speech bubble
 * (or the page bookmark) and the pitch. Sealed: parchment with a question mark, or for a page-based box the page as a few big pixels baked off
 * the main thread, so nothing legible reads through, under the word SEALED. `layout` is `column` (a wide page), `stack` (a phone's page-based
 * strip or current card) or `row` (a phone's small row).
 *
 * @element mc-run-issue
 * @prop model - `RunIssueCardModel`.
 * @attr layout - `column` | `stack` | `row`.
 * @fires mc-run - `RunEvent`.
 */
export class McRunIssue extends LitElement {
  static override styles = [ThemeStyles, McRunIssueStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
    status: { type: String, reflect: true },
  };

  declare model: RunIssueCardModel | null;
  declare layout: "column" | "stack" | "row";
  declare status: string;
  readonly #relay = new FeatureRelay<RunEvent>(this, RUN_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.layout = "column";
    this.status = "";
  }

  protected override willUpdate(): void {
    this.status = this.model?.status ?? "";
  }

  #art(m: RunIssueCardModel) {
    const art = m.art;
    if (art.kind === "mark") return html`<span class="mark" aria-hidden="true">?</span>`;
    if (art.kind === "villain") {
      return art.picture
        ? html`<mc-picture-tile
            class=${art.gray ? "pic gray" : "pic"}
            .picture=${{ ...art.picture, cover: { x: 0.5, y: 0.12, centered: true } }}
            .frame=${0}
            ground="ink"
          ></mc-picture-tile>`
        : nothing;
    }
    if (m.status === "sealed") {
      return html`${art.pixelSrc ? html`<img class="pixels" alt="" aria-hidden="true" src=${art.pixelSrc} />` : nothing}
        <span class="sealed">${m.sealedWord.toLocaleUpperCase()}</span>`;
    }
    return html`<mc-page-crop class="pic" .src=${art.src} .crop=${art.crop}></mc-page-crop>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const finished = m.status === "finished";
    const paged = m.art.kind === "page";
    return html`<div class="art">
        ${this.#art(m)}
        ${
          m.status === "current" && m.teaser
            ? html`<mc-briefing-speech-bubble class="teaser" text=${m.teaser}></mc-briefing-speech-bubble>`
            : nothing
        }
        ${
          finished && paged
            ? html`<button
                type="button"
                class="chip"
                data-stop=${`read:${m.nodeId}`}
                aria-label=${m.readName}
                @click=${(event: Event) => {
                  event.stopPropagation();
                  this.#relay.say({ type: "read", nodeId: m.nodeId });
                }}
              >
                ${m.readLabel.toLocaleUpperCase()}
              </button>`
            : nothing
        }
      </div>
      <div class="foot">
        <p class="kicker">${m.kicker}</p>
        ${m.title ? html`<p class="title">${m.title}</p>` : nothing}
        ${m.status === "current" && m.blurb ? html`<p class="blurb">${m.blurb}</p>` : nothing}
        ${m.status === "current" && m.progress ? html`<p class="blurb">${m.progress}</p>` : nothing}
        ${finished && m.result ? html`<p class="result">${m.result}</p>` : nothing}
      </div>
      ${
        finished
          ? html`<button
              type="button"
              class="hit"
              data-stop=${`issue:${m.nodeId}`}
              aria-label=${m.openName}
              @click=${(event: Event) => {
                event.stopPropagation();
                this.#relay.say({ type: "open", nodeId: m.nodeId });
              }}
            ></button>`
          : nothing
      }`;
  }
}
