import { css } from "lit";

export const McCampaignCaptionStyles = css`
  :host {
    display: block;
    width: fit-content;
    max-width: 100%;
    box-sizing: border-box;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 3px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
    padding: 9px 12px;
  }
  p {
    margin: 0;
    font-family: var(--mc-font-body);
    font-style: italic;
    font-weight: 800;
    font-size: var(--mc-caption-size, 13px);
    line-height: 1.3;
  }
`;
