import { css } from "lit";

/**
 * A compact strip over the table's top edge: one or two short lines and, when it has them, small buttons beside the words.
 * The host element takes no press (the layer under it stays playable); only the strip does. On a phone it spans the width
 * less the gutters and the buttons wrap under the words.
 */
export const McRoomHostNoticeStyles = css`
  :host {
    position: absolute;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    display: block;
    width: min(520px, calc(100% - 16px));
    z-index: 1500;
    pointer-events: none;
    color: var(--mc-text-ink);
  }
  :host([hidden]) {
    display: none;
  }
  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    padding: 6px 10px;
    pointer-events: auto;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    border-left-width: 8px;
    border-left-color: var(--mc-line-red);
    box-shadow: 3px 3px 0 var(--mc-fill-ink);
  }
  :host([kind="changed"]) .notice {
    border-left-color: var(--mc-line-heal);
  }
  .words {
    flex: 1 1 180px;
    min-width: 0;
  }
  .heading,
  .detail {
    margin: 0;
    font-family: var(--mc-font-body);
    overflow-wrap: anywhere;
  }
  .heading {
    font-size: 14px;
    font-weight: 800;
  }
  .detail {
    font-size: 12px;
  }
  .buttons {
    display: flex;
    gap: 8px;
    flex: 0 1 auto;
  }
  .buttons mc-button {
    min-width: 120px;
    height: 36px;
  }
  @media (max-width: 480px) {
    .buttons {
      flex: 1 1 100%;
    }
    .buttons mc-button {
      flex: 1 1 0;
    }
  }
`;
