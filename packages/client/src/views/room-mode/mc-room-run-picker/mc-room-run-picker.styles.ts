import { css } from "lit";

export const McRoomRunPickerStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .intro,
  .status,
  .note {
    margin: 0 0 12px;
    font-family: var(--mc-font-body);
    font-size: 15px;
    line-height: 1.35;
  }
  .status {
    font-weight: 800;
  }
  .note {
    margin: 12px 0 0;
    font-weight: 800;
    color: var(--mc-text-red);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .run {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px 14px;
    padding: 10px 12px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
  }
  .text {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .chip {
    align-self: flex-start;
    --stamp-height: 20px;
    --stamp-pad: 6px;
  }
  .detail,
  .heroes {
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .heroes {
    font-weight: 800;
  }
  .run mc-popup-button {
    min-width: 120px;
    height: 44px;
  }
  @container mc-screen (max-width: 520px) {
    .run {
      grid-template-columns: minmax(0, 1fr);
    }
    .run mc-popup-button {
      width: 100%;
    }
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr;
    height: 48px;
  }
`;
