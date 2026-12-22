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
  /* Narrow, the buttons stack, each the bar's full width, so no label runs off the bar (#1544: Ready check beside Open
     the Briefing) and nothing moves when Ready check turns to Ask again. */
  .buttons {
    display: flex;
    flex-direction: column;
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
    /* Wide, side by side at the bar's right end: each button as wide as its whole label, the pair at least the width
       Start always had and up to most of the bar, wrapping only past that. Start keeps the right edge. */
    .buttons {
      flex-direction: row;
      flex-wrap: wrap;
      justify-content: flex-end;
      flex: 0 1 auto;
      min-width: 240px;
      max-width: 70%;
    }
  }
  @container mc-screen (max-height: 480px) {
    :host {
      margin: 0 16px 6px;
      padding: 6px 10px;
    }
    /* A short screen (a phone held sideways) has no height to stack them in: side by side, wrapping only when the two
       labels do not fit across. */
    .buttons {
      flex-direction: row;
      flex-wrap: wrap;
    }
    .buttons mc-lobby-button {
      --mc-lobby-button-height: 44px;
    }
  }
`;
