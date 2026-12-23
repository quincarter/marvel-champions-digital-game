import { css } from "lit";

export const McAccountReplaceStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    flex: none;
    gap: 12px;
    min-width: 0;
    max-width: 640px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .what {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-caution);
    border-radius: var(--mc-radius);
  }
  .buttons {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 440px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  /* The red deep tokens, as "Delete my account" (mc-button reads these three locally). */
  mc-button.danger {
    --fill: var(--mc-fill-red-deep);
    --ink: var(--mc-text-paper);
    --line: var(--mc-line-red-deep);
  }
  .status:empty {
    display: none;
  }
`;
