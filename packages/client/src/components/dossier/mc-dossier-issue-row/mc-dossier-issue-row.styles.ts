import { css } from "lit";

export const McDossierIssueRowStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 64px;
    padding: 6px;
    background: var(--mc-fill-void);
    color: var(--mc-text-paper);
  }
  :host([status="current"]) {
    background: var(--mc-fill-ink);
  }
  :host([status="sealed"]),
  :host([status="open"]) {
    background: var(--mc-fill-spent);
    color: var(--mc-text-ink);
  }
  :host([data-stop]:not([data-stop=""])) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .thumb {
    flex: none;
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
  }
  mc-card-art.grey {
    filter: grayscale(1);
  }
  .mark {
    font-size: 18px;
    opacity: 0.4;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .kicker {
    opacity: 0.7;
    font-size: var(--mc-small-10);
  }
  .title {
    font-size: 15px;
  }
  .result {
    opacity: 0.7;
    font-size: var(--mc-small-10);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text {
    pointer-events: none;
  }
`;
