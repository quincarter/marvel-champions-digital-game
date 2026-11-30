import { css } from "lit";

export const McDossierHiddenStyles = css`
  :host {
    display: flex;
    gap: 16px;
    align-items: flex-start;
  }
  .stamp {
    flex: none;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    padding: 4px;
    text-align: center;
    font-size: 13px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .state {
    font-size: 18px;
  }
  .caption {
    opacity: 0.7;
  }
  .citation {
    font-size: var(--mc-small-10);
    opacity: 0.45;
  }
`;
