import { css } from "lit";

/**
 * Three looks over one structure: a head (the picture and the words), a note, and the answers. The plain look is a flex
 * column with a 6px gap; the boxed look is a framed block; the card look adds the picture beside the words.
 */
export const McAnswerRowStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 10px;
  }
  .head {
    display: flex;
    gap: 10px;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .heading {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .detail {
    font-size: 12px;
    line-height: 1.3;
    opacity: 0.8;
  }
  .note {
    margin: 0;
    font-size: 12px;
    opacity: 0.8;
  }
  .answers {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  mc-chip {
    --chip-size: 13px;
    min-height: 44px;
  }
  mc-chip.alert {
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
  }

  /* The boxed look: a parchment card, the line over what has been answered, the answers side by side. */
  :host([look="boxed"]) {
    display: block;
    padding: 10px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  :host([look="boxed"]) .words {
    display: block;
  }
  :host([look="boxed"]) .heading {
    font-size: 15px;
  }
  :host([look="boxed"]) .detail {
    margin: 4px 0 8px;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.25;
    opacity: 0.75;
  }
  :host([look="boxed"]) .detail[data-tone="done"] {
    opacity: 1;
    color: var(--mc-text-heal);
  }
  :host([look="boxed"]) .answers {
    flex-direction: row;
    gap: 8px;
  }
  :host([look="boxed"]) mc-chip {
    --chip-pad: 6px;
    flex: 1 1 0;
  }

  /* The card look: the picture at the left of the words, the chosen chip red. */
  :host([look="card"]) {
    padding-bottom: 8px;
  }
  .art {
    flex: none;
    width: 56px;
    height: 78px;
  }
  .art mc-picture-tile {
    height: 100%;
  }
  :host([look="card"]) .words {
    display: block;
    padding-top: 2px;
  }
  :host([look="card"]) .heading {
    font-size: 15px;
    line-height: 1.2;
  }
  :host([look="card"]) .detail {
    margin-top: 2px;
    opacity: 0.85;
  }
  :host([look="card"]) mc-chip {
    --chip-on-fill: var(--mc-fill-red);
  }
`;
