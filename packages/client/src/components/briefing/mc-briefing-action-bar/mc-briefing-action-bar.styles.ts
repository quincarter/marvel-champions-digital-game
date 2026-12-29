import { css } from "lit";

/** Laid out by its own width: under the paper column of a wide page, the whole foot of a phone's. */
export const McBriefingActionBarStyles = css`
  :host {
    display: block;
    container-type: inline-size;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px 12px;
    box-sizing: border-box;
    min-height: 88px;
    padding: 12px 20px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .beside {
    flex: 1 1 140px;
    min-width: 0;
    display: flex;
    align-items: center;
  }
  .beside:empty {
    flex-basis: 0;
  }
  .reason {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .watch {
    max-width: 380px;
    --toggle-wrap: normal;
    min-width: 0;
  }
  .map,
  .edit {
    flex: none;
    min-width: 120px;
    height: 56px;
    --mc-button-size: 15px;
  }
  .open {
    flex: 1 1 220px;
    max-width: 340px;
    min-width: 220px;
    height: 56px;
    --mc-button-size: 22px;
  }
  /* The entrance's last beat, only on a button that can be pressed. */
  .open:not([disabled]) {
    animation: var(--mc-enter-cta, none);
  }
  :host([phone]) .bar {
    flex-wrap: nowrap;
    gap: 8px;
    min-height: 68px;
    padding: 8px 10px;
  }
  :host([phone]) .beside {
    display: none;
  }
  :host([phone]) .map,
  :host([phone]) .edit {
    min-width: 62px;
    height: 48px;
    --mc-button-size: 13px;
  }
  :host([phone]) .open {
    flex: 1 1 0;
    min-width: 0;
    height: 48px;
    --mc-button-size: 17px;
  }
`;
