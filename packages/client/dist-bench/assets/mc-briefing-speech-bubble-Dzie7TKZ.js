import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
// src/components/briefing/shared/briefing.styles.ts
/**
* The type roles are the campaign-wide ones (`components/campaign/shared/campaign-text.styles.ts`): the Briefing adds none of its
* own, only sets `--campaign-*` custom properties where a size or opacity differs.
*/
var BriefingTextStyles = CampaignTextStyles;
i`
  :host {
    display: block;
    min-width: 0;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
`;
/** The look the Briefing own pressable parts share (the `McPress` subclasses): a block, pointer cursor on a focus stop, no text selection. */
var BriefingPressStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([data-stop]:not([data-stop=""])) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
`;
// src/components/briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.styles.ts
var McBriefingSpeechBubbleStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .bubble {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    gap: 4px;
    max-width: 100%;
    box-sizing: border-box;
    padding: 12px 16px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    border-radius: 16px;
    box-shadow: 5px 5px 0 var(--mc-fill-ink);
  }
  .bubble::before,
  .bubble::after {
    content: "";
    position: absolute;
    top: 14px;
    width: 0;
    height: 0;
    border-style: solid;
  }
  .bubble::before {
    left: -15px;
    border-width: 8px 12px 8px 0;
    border-color: transparent var(--mc-line-ink) transparent transparent;
  }
  .bubble::after {
    left: -9px;
    border-width: 8px 12px 8px 0;
    border-color: transparent var(--mc-fill-card) transparent transparent;
    top: 14px;
  }
  .words {
    font-weight: 700;
    font-size: var(--bubble-size, 15px);
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
`;
// src/components/briefing/mc-briefing-speech-bubble/McBriefingSpeechBubble.ts
/**
* # Briefing speech bubble
* The white speech bubble of the story line: a 3px ink border, an offset ink shadow and a tail pointing left at the portrait.
* The speaker is named in Hero Red capitals over the words when the story names one; the bubble is as wide as its words (up to
* its room) and wraps beyond that.
*
* @element mc-briefing-speech-bubble
* @attr text - The line, already translated.
* @attr speaker - Who says it, already translated; none for narration.
*/
var McBriefingSpeechBubble = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingSpeechBubbleStyles
	];
	static properties = {
		text: { type: String },
		speaker: { type: String }
	};
	constructor() {
		super();
		this.text = "";
		this.speaker = "";
	}
	render() {
		return b`<div class="bubble">
      ${this.speaker ? b`<span class="label red who">${this.speaker.toLocaleUpperCase()}</span>` : A}
      <span class="words">${this.text}</span>
    </div>`;
	}
};
// src/components/briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.ts
if (!customElements.get("mc-briefing-speech-bubble")) customElements.define("mc-briefing-speech-bubble", McBriefingSpeechBubble);
export { BriefingTextStyles as n, BriefingPressStyles as t };
