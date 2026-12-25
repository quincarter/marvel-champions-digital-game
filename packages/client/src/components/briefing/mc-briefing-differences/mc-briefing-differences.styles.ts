import { css } from "lit";

/** An ink frame on paper with a red spine: the one block on the page that says the rules are not the usual ones. */
export const McBriefingDifferencesStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-sizing: border-box;
    padding: 12px 14px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    border-inline-start: 6px solid var(--mc-text-red);
  }
  h2,
  h3,
  p,
  ul {
    margin: 0;
    padding: 0;
  }
  h2 {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 19px;
    letter-spacing: 2px;
    line-height: 1.05;
    text-transform: uppercase;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 4px;
    list-style: none;
  }
  ul.open {
    gap: 10px;
  }
  li {
    min-width: 0;
  }
  ul.items {
    list-style: disc;
    padding-inline-start: 18px;
    gap: 2px;
    margin-top: 2px;
    font-size: var(--mc-small-12);
    line-height: 1.4;
  }
  .items li {
    opacity: 0.85;
  }
  h3 {
    font-weight: 800;
    font-size: var(--mc-small-12);
    line-height: 1.3;
  }
  p {
    font-size: var(--mc-small-12);
    line-height: 1.45;
    opacity: 0.85;
    overflow-wrap: break-word;
  }
  .page {
    font-size: var(--mc-small-9);
    font-weight: 800;
    letter-spacing: 0.6px;
    white-space: nowrap;
    opacity: 0.7;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  mc-button {
    height: 44px;
    flex: 1 1 130px;
    --mc-button-size: 14px;
  }
`;
