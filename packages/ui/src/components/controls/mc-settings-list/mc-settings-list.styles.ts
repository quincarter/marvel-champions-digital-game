import { css } from "lit";

export const McSettingsListStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--settings-gap, 0);
    color: var(--mc-text-paper);
  }
  .heading {
    margin: 14px 0 4px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .choice {
    margin: var(--settings-choice-margin, 0);
  }
  .caption {
    margin-bottom: 6px;
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
`;
