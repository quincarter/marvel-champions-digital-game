import { css } from "lit";

export const McAftermathStoryStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .art {
    position: relative;
    flex: 1 1 auto;
    min-height: 110px;
    background: var(--mc-fill-void);
    display: grid;
    place-items: center;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .note {
    padding: 12px;
    text-align: center;
  }
  .bubble {
    position: relative;
    z-index: 1;
    align-self: flex-start;
    max-width: min(420px, calc(100% - 32px));
    margin: -64px 16px 16px;
    padding: 10px 14px;
    background: var(--mc-fill-card);
    color: var(--mc-text-card);
    border: 2px solid var(--mc-line-ink);
    box-shadow: 4px 4px 0 var(--mc-fill-red);
  }
  .speaker {
    margin-bottom: 4px;
    opacity: 0.6;
    color: var(--mc-text-card);
  }
  .line {
    margin: 0;
    font-weight: 700;
    font-size: 14px;
    line-height: 1.35;
  }
`;
