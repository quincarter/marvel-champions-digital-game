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
    --bubble-tail-at: 40px;
    --bubble-size: 14px;
    --bubble-pad: 10px 14px;
  }
`;
