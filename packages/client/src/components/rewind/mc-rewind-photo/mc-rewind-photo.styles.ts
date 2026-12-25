import { css } from "lit";

export const McRewindPhotoStyles = css`
  :host {
    position: relative;
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .frame {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-paper);
    transform: rotate(-3deg);
  }
  .window {
    position: absolute;
    inset: 10px 10px 10px 10px;
    overflow: hidden;
    background: var(--mc-fill-ink);
  }
  .fill {
    position: absolute;
    inset: 0;
    filter: grayscale(1);
  }
  .fill.colour {
    filter: none;
  }
  .panel {
    position: absolute;
    max-width: none;
    filter: grayscale(1);
  }
  .taunt {
    position: absolute;
    right: 8px;
    bottom: 40px;
    max-width: min(260px, calc(100% - 24px));
  }
`;
