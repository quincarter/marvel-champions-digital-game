import { css } from "lit";

export const McRoomChatDialogStyles = css`
  :host {
    display: contents;
  }
  .notice {
    margin: 0;
    font-size: 13px;
    line-height: 1.35;
  }
  .lines {
    height: 100%;
  }
  .close {
    position: relative;
    display: block;
    height: var(--mc-target-height, 44px);
    --mc-button-size: 13px;
  }
  .popout,
  .window-close {
    position: relative;
    display: block;
    flex: none;
    min-width: 88px;
    height: 34px;
    --mc-button-size: 12px;
    cursor: pointer;
  }
  .window-close {
    min-width: 100px;
  }
  .popped {
    display: grid;
    gap: 12px;
    justify-items: center;
    align-content: center;
    height: 100%;
    text-align: center;
  }
  .popped p {
    margin: 0;
  }
  .popped .waiting {
    max-width: 100%;
    padding: 6px 10px;
    border: 2px solid var(--mc-line-ink);
    overflow-wrap: anywhere;
  }
  .bring-back {
    position: relative;
    display: block;
    min-width: 160px;
    height: var(--mc-target-height, 44px);
    --mc-button-size: 13px;
  }
`;
