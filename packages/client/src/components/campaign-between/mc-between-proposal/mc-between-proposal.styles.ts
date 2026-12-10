import { css } from "lit";

export const McBetweenProposalStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
    background: color-mix(in srgb, var(--mc-fill-void) 60%, transparent);
  }
  .options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px 10px;
    padding-top: 6px;
  }
  .line {
    opacity: 0.9;
  }
  .locked {
    color: var(--mc-text-cost);
  }
  .marks {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  .buttons {
    display: flex;
    gap: 10px;
  }
  .buttons mc-button {
    flex: 1 1 0;
    max-width: 200px;
    height: 44px;
    --mc-button-size: 15px;
  }
`;
