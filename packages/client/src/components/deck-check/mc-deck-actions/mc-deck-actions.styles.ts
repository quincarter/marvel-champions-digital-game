import { css } from "lit";

export const McDeckActionsStyles = css`
  :host {
    display: flex;
    gap: 8px;
    flex-direction: column;
  }
  :host([layout="row"]) {
    flex-direction: row;
    flex-wrap: wrap;
    container-type: inline-size;
  }
  mc-button {
    height: 52px;
  }
  .edit,
  .showcase {
    flex: none;
  }
  /* Narrow footer: Edit and Showcase share the first line, Start game takes the whole second line. */
  :host([layout="row"]) .edit,
  :host([layout="row"]) .showcase {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([layout="row"]) .start {
    flex: 1 1 100%;
  }
  /* A footer wide enough (a tablet, a phone held sideways, where height is short) keeps the three on one line. */
  @container (min-width: 560px) {
    :host([layout="row"]) .edit,
    :host([layout="row"]) .showcase {
      flex: 0 0 150px;
    }
    :host([layout="row"]) .start {
      flex: 1 1 0;
    }
  }
  .status {
    flex: 1 1 100%;
    margin: 0;
    font: 600 13px/1.3 var(--mc-font-body);
    color: var(--mc-text-paper);
  }
  .status[data-empty] {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  :host([showcase-tone="success"]) .status {
    color: var(--mc-text-stunned);
  }
  :host([showcase-tone="error"]) .status {
    color: var(--mc-text-caution);
  }
`;
