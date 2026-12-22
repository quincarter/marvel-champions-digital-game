import { css } from "lit";

/** Unlocks' own part of the shared shell: one column at most 760px wide, the list taking what the points and switches leave. */
export const McUnlocksPageStyles = css`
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
    --shell-gap: 10px;
    --shell-pad-top: 14px;
  }
  mc-unlocks-points,
  mc-unlocks-switches {
    flex: none;
  }
  /* The list and the guide scroll themselves and take what the points and switches leave. */
  mc-unlocks-list,
  mc-unlocks-guide {
    flex: 1 1 0;
    min-height: 0;
  }
  /* On a short screen the shell's body scrolls instead (issue #1336): the list and the guide take their full height. */
  @container mc-screen (max-height: 560px) {
    mc-unlocks-list,
    mc-unlocks-guide {
      flex: none;
    }
  }
`;
