import { css } from "lit";

/** What Play online's elements share: the paragraph and the look of the chips used as buttons. */
export const OnlineBaseStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.35;
    opacity: 0.85;
  }
  mc-chip {
    --chip-height: 44px;
    --chip-size: 15px;
    --chip-fill: var(--mc-fill-paper);
  }
  mc-chip.primary {
    --chip-height: 52px;
    --chip-size: 22px;
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
    --chip-line: var(--mc-fill-red);
  }
`;
