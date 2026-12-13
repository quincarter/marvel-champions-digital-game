import { css } from "lit";

/** A quiet line under what it explains, and what was wrong with the last thing asked. */
export const NotesStyles = css`
  .note,
  .error {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .note {
    opacity: 0.75;
  }
  .error {
    color: var(--mc-text-red);
    font-weight: 700;
  }
  .error:empty {
    display: none;
  }
`;
