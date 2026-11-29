import { css } from "lit";

export const McLobbyChatPillStyles = css`
  :host {
    display: block;
  }
  .pill {
    position: relative;
  }
  /* The label slides left to make room for the badge (mc-button's own shift). */
  .pill[data-unread] mc-lobby-button {
    --mc-label-shift: -10px;
  }
  .badge {
    position: absolute;
    top: 50%;
    right: 12px;
    transform: translateY(-50%);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.05em;
    color: var(--mc-text-paper);
    pointer-events: none;
  }
`;
