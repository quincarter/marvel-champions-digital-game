import { css } from "lit";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";

/**
 * The type every Aftermath element shares: paper words on the ink ground, tracked capitals, the body face and Bangers,
 * and the entrance's keyframes.
 */
export const AftermathTextStyles = [
  CampaignTextStyles,
  EntranceStyles,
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
  `,
];
