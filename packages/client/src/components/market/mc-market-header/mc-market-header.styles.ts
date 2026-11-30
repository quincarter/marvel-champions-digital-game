import { css } from "lit";

export const McMarketHeaderStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 16px;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .wallets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 10px 16px;
  }
  .chips-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
    margin-top: 6px;
  }
  .lead-big {
    font-size: 26px;
  }
  .hint {
    flex: 1 1 180px;
    min-width: 0;
    font-size: var(--mc-small-12);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-left: auto;
  }
  .afford {
    flex: 0 1 230px;
  }
  :host([layout="phone"]) {
    margin: 0 -16px;
    padding: 14px 16px 14px;
    background: var(--mc-fill-parchment);
    border-bottom: 3px solid var(--mc-line-ink);
  }
  :host([layout="phone"]) .wallets {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;
  }
  :host([layout="phone"]) .chips-row {
    flex-wrap: nowrap;
    gap: 8px;
  }
  :host([layout="phone"]) .chips {
    flex: 1 1 0;
    margin: 0;
    gap: 8px;
  }
  :host([layout="phone"]) .chips {
    flex-wrap: nowrap;
  }
  :host([layout="phone"]) mc-market-chip {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([layout="phoneLandscape"]) {
    height: 100%;
    overflow-y: auto;
    padding: 14px;
    background: var(--mc-fill-parchment);
    border-bottom: 0;
    border-right: 2px solid var(--mc-line-ink);
    gap: 10px;
  }
  :host([layout="phoneLandscape"]) .wallets {
    grid-template-columns: minmax(0, 1fr);
  }
  :host([layout="phoneLandscape"]) .chips-row {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  :host([layout="phoneLandscape"]) .chips {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin: 0;
    gap: 8px;
  }
  :host([layout="tabletPortrait"]) .chips,
  :host([layout="wide"]) .chips {
    margin-left: auto;
  }
`;
