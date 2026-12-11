import { css } from "lit";

export const McLobbyHostBannerStyles = css`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  :host([hidden]) {
    display: none;
  }
  .banner {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 12px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    border-left-width: 10px;
    border-left-color: var(--mc-line-red);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  :host([kind="changed"]) .banner {
    border-left-color: var(--mc-line-heal);
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 16px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  .detail,
  .reasons {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .reasons {
    padding-left: 18px;
    font-size: 13px;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .buttons mc-lobby-button {
    flex: 1 1 160px;
  }
`;
