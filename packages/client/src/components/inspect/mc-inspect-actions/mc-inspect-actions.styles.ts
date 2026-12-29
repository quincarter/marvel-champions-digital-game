import { css } from "lit";

export const McInspectActionsStyles = css`
  :host {
    display: block;
    color: var(--mc-text-paper);
    --mc-button-size: 12px;
  }
  .buttons {
    display: flex;
    gap: 9px;
  }
  .buttons[data-stack] {
    flex-direction: column;
    gap: 4px;
  }
  .button {
    flex: 1 1 0;
    min-width: 0;
    height: var(--inspect-button, 52px);
    --mc-button-size: 18px;
  }
  /* "Play it" is the sheet's one big red button; "Use as resource" sits beside it, smaller. */
  .button[data-id="play"] {
    flex: 2 1 0;
    --mc-button-size: 22px;
  }
  .button[data-id="pay"]:not(:only-child) {
    --mc-button-size: 13px;
  }
  :host([compact]) .buttons {
    gap: 6px;
  }
  :host([compact]) .button[data-id="play"] {
    flex: 1.5 1 0;
    --mc-button-size: 20px;
  }
  .button[data-id^="ability:"]:not(:first-child) {
    --mc-button-size: 12px;
  }
  .note {
    display: grid;
    place-items: center;
    min-height: var(--inspect-button, 52px);
    margin: 0;
    padding: 6px 10px;
    text-align: center;
    font-size: 14px;
    line-height: 1.35;
    border: 3px solid var(--mc-line-red);
    background: color-mix(in srgb, var(--mc-fill-red) 20%, transparent);
  }
`;
