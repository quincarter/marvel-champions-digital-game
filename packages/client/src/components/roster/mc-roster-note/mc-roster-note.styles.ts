import { css } from "lit";

export const McRosterNoteStyles = css`
  :host {
    display: flex;
    gap: 16px;
    box-sizing: border-box;
    padding: 6px 10px;
    border: 1.5px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .lines {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  p {
    margin: 0;
  }
  .word {
    margin-right: 12px;
  }
  .detail {
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
  }
  .cast {
    flex: 1 1 0;
    min-width: 0;
    --campaign-label-size: 10px;
    opacity: 0.5;
  }
  :host([phone]) .cast {
    display: none;
  }
`;
