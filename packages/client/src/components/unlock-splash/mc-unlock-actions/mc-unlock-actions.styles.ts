import { css } from "lit";

export const McUnlockActionsStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 14px;
    min-width: 0;
    color: var(--mc-text-ink-on-hue);
  }
  button {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 48px;
    padding: 0 22px;
    cursor: pointer;
    text-align: center;
    border: 2px solid var(--mc-line-ink-on-hue, currentColor);
    font-family: var(--mc-font-display);
    font-size: 17px;
    letter-spacing: 0.5px;
    color: var(--mc-text-ink-on-hue);
  }
  button:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  button:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
  .skip {
    border-style: dashed;
    opacity: 0.8;
  }
  .continue {
    flex: 1 1 280px;
    max-width: 480px;
    height: 54px;
    --mc-button-size: 17px;
  }
  .back {
    flex: 0 1 auto;
    min-width: 200px;
  }
  @container mc-screen (max-width: 520px) {
    :host {
      gap: 8px;
    }
    .continue,
    .back {
      flex: 1 1 100%;
      max-width: none;
    }
    .continue {
      height: 48px;
    }
    button {
      height: 44px;
    }
  }
  @container mc-screen (max-height: 520px) {
    :host {
      gap: 10px;
    }
    button {
      height: 38px;
    }
    .continue {
      height: 42px;
    }
  }
`;
