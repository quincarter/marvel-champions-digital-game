import { css } from "lit";

/** Takes the colour of its ground: the ink side column, or a white panel on a phone. */
export const McAdminAccountStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 14px;
    line-height: 1.4;
  }
  p {
    margin: 0;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .role {
    display: block;
    font-size: 13px;
    font-weight: 400;
    opacity: 0.85;
  }
  mc-button {
    --mc-button-size: 12px;
    height: 44px;
  }
`;
