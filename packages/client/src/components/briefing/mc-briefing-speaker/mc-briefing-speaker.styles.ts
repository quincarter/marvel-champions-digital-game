import { css } from "lit";

export const McBriefingSpeakerStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 20px;
    min-width: 0;
    --portrait: 92px;
    --bubble-size: 18px;
    --bubble-pad: 14px 18px;
  }
  :host([phone]) {
    --portrait: 56px;
    --bubble-size: 15px;
    --bubble-pad: 10px 12px;
  }
  .portrait {
    position: relative;
    flex: none;
    width: var(--portrait);
    height: var(--portrait);
    border-radius: 50%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 0 0 0 3px var(--mc-fill-card);
    box-sizing: border-box;
    display: grid;
    place-items: center;
    animation: var(--mc-enter-portrait, none);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .initial {
    font-family: var(--mc-font-display);
    font-size: calc(var(--portrait) * 0.5);
    color: var(--mc-text-paper);
    line-height: 1;
  }
  mc-briefing-speech-bubble {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 4px;
  }
`;
