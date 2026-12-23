import { css } from "lit";

export const McAccountGamePickStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    min-height: 0;
    max-width: 640px;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }
  h2 {
    flex: 1 1 auto;
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.04em;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .note {
    flex-basis: 100%;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .foot mc-button {
    flex: 1 1 140px;
  }
  .list {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 2px;
  }
  mc-check-row {
    flex: none;
    /* A long history only draws the rows near the view. */
    content-visibility: auto;
    contain-intrinsic-size: auto 60px;
  }
  mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  .status:empty {
    display: none;
  }
  /* A phone held sideways: less room for everything but the rows. */
  @container mc-screen (max-height: 500px) {
    :host {
      gap: 6px;
    }
    h2 {
      font-size: 18px;
    }
    p {
      font-size: 12px;
    }
  }
`;
