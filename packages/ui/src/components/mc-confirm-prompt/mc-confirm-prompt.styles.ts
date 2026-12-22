import { css } from "lit";

export const McConfirmPromptStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .sentence {
    margin: 0;
    font-size: 16px;
    line-height: 1.45;
    white-space: pre-line;
    opacity: 0.9;
  }
  .buttons {
    --button-row-gap: 12px;
    --button-row-height: 48px;
  }
  /* Three answers (Unlock's Keep playing, Whole campaign, Just this scenario) don't fit side by side on a phone: one
     under another there, each at the row's height. */
  @container mc-screen (max-width: 600px) {
    .buttons.many {
      grid-auto-flow: row;
      grid-auto-columns: auto;
      grid-auto-rows: var(--button-row-height, 48px);
      height: auto;
    }
  }
  .footer {
    display: grid;
    gap: 10px;
  }
  .buttons.small {
    --button-row-height: 36px;
    --popup-button-size: 11px;
    width: 200px;
    max-width: 100%;
    justify-self: center;
  }
  .tag {
    display: inline-block;
    margin-left: 8px;
    padding: 1px 6px;
    border: 1.5px solid var(--mc-fill-red, #d4262e);
    border-radius: 4px;
    background: color-mix(in srgb, var(--mc-fill-red, #d4262e) 28%, transparent);
    font: 700 9px var(--mc-font-mono, monospace);
    letter-spacing: 1px;
    vertical-align: middle;
  }

  /* The ink tone: the confirm over Pause, above the sheet it covers. */
  :host([tone="ink"]) {
    z-index: 5;
  }
  :host([tone="ink"]) mc-dialog {
    --dialog-inset: 16px;
    --dialog-pad: 20px;
    --popup-button-size: 18px;
  }
  :host([tone="ink"]) .sentence {
    font-weight: 700;
    line-height: 1.4;
    opacity: 1;
    white-space: normal;
  }
  :host([tone="ink"]) .buttons {
    --button-row-gap: 10px;
  }
  /* The ink tone for a one-time question or notice: the same box, with the sentence as written. */
  :host([tone="ink"][plain]) .sentence {
    font-weight: 400;
    line-height: 1.45;
    opacity: 0.9;
    white-space: pre-line;
  }
  @container mc-screen ((max-width: 380px) or (max-height: 480px)) {
    :host([tone="ink"]) mc-dialog {
      --dialog-pad: 14px;
    }
    :host([tone="ink"]) .sentence {
      font-size: 14px;
    }
    :host([tone="ink"]) .buttons {
      --button-row-height: 44px;
    }
  }
`;
