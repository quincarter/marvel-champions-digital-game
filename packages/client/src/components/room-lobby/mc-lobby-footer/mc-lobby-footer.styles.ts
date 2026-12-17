import { css } from "lit";

export const McLobbyFooterStyles = css`
  :host {
    display: block;
    container-type: inline-size;
    box-sizing: border-box;
    margin: 6px 16px 10px;
    padding: 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([hidden]) {
    display: none;
  }
  .foot {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .words {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-family: var(--mc-font-body);
    font-weight: 500;
    font-size: 12px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .words[data-bold] {
    font-weight: 800;
  }
  /* Each button is as wide as its whole label, and the row shares out what is left; two that do not fit side by side
     wrap, one above the other, rather than run off the bar (#1544: Ready check beside Open the Briefing). */
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .buttons mc-lobby-button {
    flex: 1 1 auto;
    min-width: 0;
    --mc-lobby-button-height: 52px;
    --mc-button-pad-inline: 16px;
  }
  @container (min-width: 600px) {
    .foot {
      flex-direction: row;
      align-items: center;
      gap: 20px;
    }
    .words {
      font-size: 13px;
    }
    /* At least the width Start always had; wider for longer labels, up to most of the bar. */
    .buttons {
      flex: 0 1 auto;
      min-width: 240px;
      max-width: 70%;
    }
  }
  @media (max-height: 480px) {
    :host {
      margin: 0 16px 6px;
      padding: 6px 10px;
    }
    .buttons mc-lobby-button {
      --mc-lobby-button-height: 44px;
    }
  }
`;
