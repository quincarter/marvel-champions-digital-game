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
    font-weight: 800;
    font-size: 11px;
  }
  .word.free {
    color: var(--mc-text-heal);
  }
  .detail {
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
  }
  .cast {
    flex: 1 1 0;
    min-width: 0;
    font-weight: 800;
    font-size: 10px;
    letter-spacing: 1.2px;
    opacity: 0.5;
  }
  :host([phone]) .cast {
    display: none;
  }
`;
