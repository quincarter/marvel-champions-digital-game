import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";

/** The type every Between scenarios element shares: paper words on the ink ground, tracked capitals, the body face and Bangers. */
export const BetweenTextStyles = [
  CampaignTextStyles,
  css`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-paper);
      --campaign-label-size: var(--mc-small-11);
      --campaign-body-size: var(--mc-small-12);
      --campaign-body-opacity: 1;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .label {
      opacity: 0.7;
    }
    .body {
      line-height: 1.35;
    }
    p,
    h2,
    h3 {
      margin: 0;
    }
  `,
];
