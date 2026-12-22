import { css } from "lit";

export const McLobbySeatBannerStyles = css`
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
  :host([kind="moving"]) .banner,
  :host([kind="elsewhere"]) .banner {
    border-left-color: var(--mc-line-heal);
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 16px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  .detail {
    margin: 0;
    font-family: var(--mc-font-body);
    font-size: 14px;
    overflow-wrap: anywhere;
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
  /* A phone held sideways has no height to spare: the words on the left, the buttons beside them, one smaller banner. */
  @container mc-screen (max-height: 480px) {
    .banner {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 12px;
      align-items: center;
      padding: 4px 10px;
    }
    .heading {
      font-size: 14px;
    }
    .detail {
      grid-column: 1;
      font-size: 12px;
    }
    .buttons {
      grid-column: 2;
      grid-row: 1 / span 2;
      flex-wrap: nowrap;
      margin: 0;
    }
    .buttons mc-lobby-button {
      flex: none;
      min-width: 140px;
    }
  }
`;
