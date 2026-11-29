import { css } from "lit";

/** Save data's own part of the shared shell: one column at most 760px wide that scrolls when the step is taller than the screen. */
export const McSaveDataPageStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  mc-settings-shell {
    --shell-column: 760px;
    --shell-gap: 16px;
  }
`;
