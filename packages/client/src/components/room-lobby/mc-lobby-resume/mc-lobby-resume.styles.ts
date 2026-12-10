import { css } from "lit";

export const McLobbyResumeStyles = css`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  .resume {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 2px solid var(--mc-line-ink);
  }
  .heading {
    font-family: var(--mc-font-body);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  p {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .own {
    font-weight: 800;
  }
  .own[data-tone="warn"] {
    color: var(--mc-text-red);
  }
  .line {
    font-size: 13px;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 10px;
    align-items: baseline;
    padding: 4px 8px;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    font-family: var(--mc-font-body);
    font-size: 13px;
  }
  .row[data-tone="warn"] {
    border-style: dashed;
    border-color: var(--mc-line-red);
  }
  .who {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .hero {
    font-weight: 800;
  }
  .standing {
    font-weight: 800;
    text-align: right;
  }
  .row[data-tone="warn"] .standing {
    color: var(--mc-text-red);
  }
  .mark {
    display: inline-block;
    min-width: 1.2em;
    text-align: center;
  }
  .hint {
    grid-column: 1 / -1;
    font-size: 12px;
    font-style: italic;
  }
  .blocked,
  .prompt {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-red);
  }
  .blocked-heading,
  .prompt-title {
    font-weight: 800;
    color: var(--mc-text-red);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .buttons mc-lobby-button {
    flex: 1 1 160px;
  }
`;
