import { css } from "lit";

export const McDossierWalletsStyles = css`
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 360px));
    gap: 12px 16px;
    margin-top: 8px;
  }
  .wallet {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px;
    border: 2px solid var(--mc-line-ink);
  }
  .dim {
    opacity: 0.6;
    font-size: var(--mc-small-10);
  }
  .balance {
    font-size: 22px;
  }
  .card {
    opacity: 0.8;
  }
  .none {
    opacity: 0.4;
  }
`;
