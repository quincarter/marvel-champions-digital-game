import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";

/** The type every Market element shares, from the panel layer's design tokens: tracked capitals, the body face, the row title and Bangers. */
export const MarketTextStyles = [
  CampaignTextStyles,
  css`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      --campaign-label-size: var(--mc-small-10);
      --campaign-body-size: var(--mc-small-12);
      --campaign-body-opacity: 0.7;
      --campaign-row-size: 15px;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .label {
      opacity: 0.7;
    }
  `,
];

/** A framed paper box: the 2px ink frame the design draws round a card, a prompt or a receipt. */
export const MarketBoxStyles = css`
  .box {
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
`;
