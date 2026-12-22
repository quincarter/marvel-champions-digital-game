import { css } from "lit";

export const McSeatMoveDialogStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .headline {
    margin: 0;
    font-size: 17px;
    line-height: 1.3;
    font-weight: 700;
  }
  .line,
  .note,
  .countdown,
  .status {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.9;
  }
  .note {
    font-size: 13px;
    opacity: 0.8;
  }
  .status.problem {
    opacity: 1;
    font-weight: 600;
  }
  .claim {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 14px 24px;
  }
  .code {
    margin: 0;
    font-family: var(--mc-font-mono);
    font-size: clamp(26px, 9cqw, 40px);
    letter-spacing: 0.06em;
    text-align: center;
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
  mc-qr-code {
    flex: 0 1 180px;
    --qr-size: 180px;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  mc-popup-button {
    position: relative;
    display: block;
    flex: 1 1 130px;
    height: var(--mc-target-height, 44px);
    --mc-button-size: 13px;
  }
  @container mc-screen (max-height: 420px) {
    mc-qr-code {
      flex-basis: 120px;
      --qr-size: 120px;
    }
    .code {
      font-size: 26px;
    }
  }
`;
