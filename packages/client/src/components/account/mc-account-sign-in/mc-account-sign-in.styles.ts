import { css } from "lit";

export const McAccountSignInStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    max-width: 440px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
  .warn {
    font-weight: 600;
  }
  /* The code to read out: large, grouped, and selectable so it can be copied. */
  .app-code {
    font-family: var(--mc-font-display);
    font-size: 36px;
    letter-spacing: 0.12em;
    line-height: 1.2;
    user-select: all;
    -webkit-user-select: all;
    overflow-wrap: anywhere;
  }
  @container mc-screen (max-width: 400px) {
    .app-code {
      font-size: 28px;
    }
  }
  .label {
    font-weight: 600;
  }
  mc-button {
    --mc-button-min-height: 48px;
    --mc-button-size: 16px;
    width: 100%;
  }
  mc-account-provider-button {
    width: 100%;
  }
  mc-text-field {
    height: 52px;
    min-width: 0;
  }
`;
