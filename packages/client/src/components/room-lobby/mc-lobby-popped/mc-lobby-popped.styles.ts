import { css } from "lit";

export const McLobbyPoppedStyles = css`
  :host {
    display: block;
  }
  .words {
    margin: 4px 2px;
    font-size: 14px;
    opacity: 0.85;
  }
  .popped {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
  }
  .popped mc-lobby-button {
    width: 160px;
  }
  /* The pill's small opaque card, with its own box so nothing under it is pressed through it. */
  :host([layout="card"]) .popped {
    display: block;
    padding: 8px 10px;
    background: var(--mc-fill-parchment);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 6px 6px 0 var(--mc-fill-ink);
  }
  :host([layout="card"]) .words {
    margin: 0 0 8px;
    font-size: 12px;
    font-weight: 700;
    opacity: 1;
  }
  :host([layout="card"]) .popped mc-lobby-button {
    width: auto;
  }
`;
