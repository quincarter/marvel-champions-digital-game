import { css } from "lit";

export const McBetweenMineStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px;
    border: 2.5px solid var(--mc-line-caution);
  }
  .options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px 10px;
    padding-top: 6px;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .buttons mc-button {
    flex: 1 1 200px;
    max-width: 320px;
    height: 48px;
    --mc-button-size: 15px;
  }
`;
