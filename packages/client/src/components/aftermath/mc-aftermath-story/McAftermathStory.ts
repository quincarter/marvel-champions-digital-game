import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathStoryModel } from "../aftermath.types.js";
import { McAftermathStoryStyles } from "./mc-aftermath-story.styles.js";

/**
 * # Aftermath story panel
 * The issue's villain (or its own artboard) full-bleed, with the issue's closing line in a speech bubble at the foot:
 * the campaign pages' own, its tail up at the picture, popping from it while the page arrives. With no picture the art
 * says what it would show.
 *
 * @element mc-aftermath-story
 * @prop model - `AftermathStoryModel`.
 */
export class McAftermathStory extends LitElement {
  static override styles = [AftermathTextStyles, McAftermathStoryStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: AftermathStoryModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="art">
        ${
          m.picture
            ? html`<mc-picture-tile .picture=${m.picture} .frame=${0}></mc-picture-tile>`
            : html`<span class="label note">${m.note}</span>`
        }
      </div>
      ${
        m.bubble
          ? html`<mc-briefing-speech-bubble
              class="bubble"
              tail="up"
              text=${m.bubble.text}
              speaker=${m.bubble.speaker ?? ""}
            ></mc-briefing-speech-bubble>`
          : nothing
      }`;
  }
}
