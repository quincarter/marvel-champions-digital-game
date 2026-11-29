import { css } from "lit";

export const McCoverActionsStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    color: var(--mc-text-paper);
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 4px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
  }
  .roster {
    min-width: 0;
    font-weight: 800;
    font-size: 12px;
    opacity: 0.75;
  }
  .issue {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    opacity: 0.5;
  }
  .cta {
    height: 62px;
    margin-bottom: 4px;
    --mc-button-size: 18px;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .pair mc-button {
    min-width: 0;
    height: 64px;
    --mc-button-size: 20px;
  }
  .expert {
    height: 52px;
    --mc-button-size: 15px;
  }
`;
