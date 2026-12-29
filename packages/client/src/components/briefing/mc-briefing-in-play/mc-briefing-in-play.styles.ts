import { css } from "lit";

export const McBriefingInPlayStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  h3 {
    margin: 0 0 10px;
    font-size: 24px;
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
  }
  mc-briefing-card-thumb {
    --thumb-height: 156px;
    border-radius: 9px;
    box-shadow: 0 6px 16px color-mix(in srgb, var(--mc-fill-ink-on-hue) 40%, transparent);
  }
  :host([phone]) mc-briefing-card-thumb {
    --thumb-height: 112px;
  }
  :host([phone]) mc-briefing-card-thumb[shape="landscape"] {
    --thumb-width: calc(50% - 7px);
    --thumb-height: auto;
  }
  mc-briefing-card-thumb[shape="landscape"] {
    --thumb-width: min(224px, 100%);
    --thumb-height: auto;
  }
`;
