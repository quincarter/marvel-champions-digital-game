import { css } from "lit";

/**
 * The page on the ink ground: the faded art and the ink bar of the campaign frame, then one scrolling column (the seats, a waiting
 * line, my hero, the questions, the group proposals). While a request is on its way the column takes no press.
 */
export const McCampaignBetweenPageStyles = css`
  :host {
    --gutter: 24px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  :host([phone]) {
    --gutter: 14px;
  }
  mc-campaign-page {
    --campaign-art-opacity: 0.1;
  }
  .body {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .body > * {
    flex: none;
  }
  :host([busy]) .body {
    pointer-events: none;
    opacity: 0.85;
  }
  .section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .columns {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }
  .col:empty {
    display: none;
  }
  :host([wide]) .columns {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    align-items: start;
    gap: 28px;
  }
  .label {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .waiting,
  .note {
    margin: 0;
    padding: 10px 14px;
    font-size: var(--mc-small-12);
    line-height: 1.35;
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
  }
  .note {
    border-color: var(--mc-line-caution);
  }
  .waiting {
    border-style: dashed;
  }
`;
