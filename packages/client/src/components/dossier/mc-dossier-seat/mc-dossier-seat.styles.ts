import { css } from "lit";

export const McDossierSeatStyles = css`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 56px;
    padding: 6px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 40%, transparent);
  }
  :host([selected]) {
    border: 3px solid var(--mc-line-ink);
    padding: 5px;
  }
  mc-card-art {
    flex: none;
    width: 44px;
    height: 44px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .name {
    font-size: 14px;
  }
  .seat {
    opacity: 0.55;
    font-size: var(--mc-small-10);
  }
  :host([compact]) {
    justify-content: center;
    min-height: 44px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  :host([compact][selected]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    padding: 6px;
  }
  .label-only {
    font-size: 15px;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text,
  .label-only {
    pointer-events: none;
  }
`;
