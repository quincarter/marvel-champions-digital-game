import { PageRowHostStyles } from "@mc/ui";
import { css } from "lit";

export const McSettingsOfferStyles = [
  PageRowHostStyles,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      /* Hangs from the row above, which drops its hairline: the two read as one row. */
      padding-top: 0;
      --mc-button-size: 14px;
    }
    .text,
    .reason {
      font-size: 14px;
      line-height: 1.35;
    }
    .reason {
      opacity: 0.75;
    }
    .notice {
      padding: 8px 10px;
      font-size: 14px;
      line-height: 1.3;
      outline: 2px solid var(--mc-line-ink);
      outline-offset: -2px;
    }
    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .buttons mc-hint-button {
      min-width: 108px;
      height: 44px;
    }
    .bar {
      display: flex;
      height: 14px;
      outline: 2px solid var(--mc-line-ink);
      outline-offset: -2px;
    }
    .bar .fill {
      width: var(--mc-offer-done, 0%);
      background: var(--mc-fill-red);
    }
    .line {
      font-size: 14px;
      font-weight: 700;
    }
  `,
];
