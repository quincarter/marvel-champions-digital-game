import { css } from "lit";

export const McPackStatusStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 30px;
    gap: 2px;
  }
  .line,
  .words {
    font-weight: 800;
    font-size: 12px;
    line-height: 1.2;
  }
  .line {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  /* A failure is a "!" and the words in Hero Red; the mark carries it where colour cannot. */
  .failure {
    color: var(--mc-text-red);
  }
  .words {
    white-space: pre;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  mc-progress-bar {
    --mc-progress-border: 2px;
    --mc-progress-line: var(--mc-line-ink);
    --mc-progress-fill: var(--mc-fill-ink);
  }
`;
