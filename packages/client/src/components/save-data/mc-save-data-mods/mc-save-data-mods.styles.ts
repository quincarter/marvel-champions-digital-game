import { css } from "lit";

export const McSaveDataModsStyles = css`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .title {
    margin: 0 0 10px;
    font-family: var(--mc-font-display);
    font-size: 22px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .body,
  .note {
    margin: 0 0 12px;
    font-size: var(--mc-small-14, 14px);
    line-height: 1.5;
    opacity: 0.9;
  }
  .note {
    color: var(--mc-text-caution, var(--mc-text-paper));
  }
  .mods {
    margin: 0 0 16px;
    padding: 0;
    list-style: none;
  }
  .mod {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    padding: 6px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
    font-size: var(--mc-small-14, 14px);
  }
  .name {
    font-weight: 700;
  }
  .version {
    opacity: 0.75;
  }
  .state {
    margin-left: auto;
    font-size: var(--mc-small-12, 12px);
  }
  .mod[data-state="unavailable"] .state,
  .mod[data-state="failed"] .state {
    color: var(--mc-text-caution, var(--mc-text-paper));
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  mc-hint-button {
    width: 220px;
    max-width: 100%;
    height: 44px;
    --mc-button-size: 13px;
  }
`;
