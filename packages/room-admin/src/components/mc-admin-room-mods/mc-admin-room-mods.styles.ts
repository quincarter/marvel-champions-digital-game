import { css } from "lit";

export const McAdminRoomModsStyles = css`
  :host {
    display: block;
  }
  h3 {
    margin: 20px 0 4px;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid var(--mc-line-ink);
  }
  .words {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .name {
    font-size: 15px;
    font-weight: 700;
    line-height: 1.35;
  }
  .detail {
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.75;
  }
  li mc-button {
    --mc-button-size: 13px;
    flex: none;
    height: 44px;
  }
  mc-search-field {
    display: block;
    height: 44px;
    margin-top: 20px;
  }
  p {
    margin: 8px 0 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .note {
    opacity: 0.75;
  }
  .rule {
    margin-top: 16px;
  }
  .error {
    color: var(--mc-text-red);
    font-weight: 700;
  }
  .done {
    font-weight: 700;
  }
  .error:empty,
  .done:empty,
  .note:empty {
    display: none;
  }
`;
