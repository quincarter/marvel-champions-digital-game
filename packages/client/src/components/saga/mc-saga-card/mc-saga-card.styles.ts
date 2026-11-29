import { css } from "lit";

export const McSagaCardStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-height: 0;
    min-width: 0;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    container: card / size;
  }
  mc-saga-art {
    flex: 1 1 0;
    min-height: 60px;
    margin: 3px 3px 0;
  }
  .foot {
    flex: none;
    max-height: 62%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 18px 18px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .sub {
    margin: 0;
    font-weight: 800;
    font-size: 12px;
    line-height: 1.4;
    opacity: 0.75;
    white-space: pre-line;
  }
  .note {
    margin: 0;
    font-weight: 800;
    font-size: 10.5px;
    letter-spacing: 1.2px;
    line-height: 1.3;
    opacity: 0.5;
  }
  /* The footnote is the one optional line: a short card gives it up. */
  @container card (max-height: 560px) {
    .note {
      display: none;
    }
  }
`;
