import { css } from "lit";

export const McAdminRoomAccessStyles = css`
  :host {
    display: contents;
  }
  .state {
    margin: 0 0 12px;
    font-weight: 700;
  }
  .note {
    margin: 0 0 16px;
  }
  /* The form's own buttons are sized in its shadow tree; a slotted one is sized here to match, after the primary. */
  mc-button[slot="start"] {
    --mc-button-size: 13px;
    flex: 1 1 140px;
    height: 44px;
    order: 2;
  }
`;
