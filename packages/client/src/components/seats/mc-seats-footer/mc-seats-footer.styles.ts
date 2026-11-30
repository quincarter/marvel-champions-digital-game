import { css } from "lit";

/** Both buttons are `mc-hint-button`s: their look is the shared kit's, this only lays them out and gives them the height. */
export const McSeatsFooterStyles = css`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .foot {
    display: flex;
    flex-direction: row;
    gap: 10px;
  }
  :host([wide]) .foot {
    flex-direction: column;
    gap: 8px;
  }
  /* The call to action's height is Scenario select's, and neither button shrinks when the footer's box is short. */
  .deck-check,
  .play {
    flex: none;
    height: 52px;
  }
  .deck-check {
    width: 140px;
    --mc-button-size: 16px;
  }
  :host([wide]) .deck-check {
    width: auto;
  }
  /* Takes what the row has left after Check and shrinks below its word's width (the label ellipsizes), so a longer Spanish
     label or a pad glyph never pushes the row past a narrow screen. */
  .play {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([wide]) .play {
    flex: none;
  }
`;
