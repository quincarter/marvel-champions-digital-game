import { css } from "lit";

export const McStepperStyles = css`
  :host {
    display: flex;
    gap: 8px;
    min-width: 0;
  }
  .arrow {
    position: relative;
    flex: none;
    width: var(--arrow-width, 78px);
  }
  .arrow mc-chip {
    height: 100%;
  }
  ::slotted(*) {
    height: 100%;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
  }
  .value {
    font-family: var(--mc-font-display);
    letter-spacing: 2px;
    font-size: 20px;
    min-width: 56px;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    align-self: center;
    opacity: var(--value-opacity, 1);
  }
  mc-chip {
    --chip-height: 44px;
    --chip-size: 18px;
  }
  :host([variant="button"]) {
    display: grid;
    grid-template-columns: var(--stepper-arrow, 44px) minmax(0, 1fr) var(--stepper-arrow, 44px);
    gap: var(--stepper-gap, 6px);
    height: var(--stepper-height, 44px);
  }
  mc-button {
    width: 100%;
    height: 100%;
  }
`;
