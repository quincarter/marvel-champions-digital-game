import { css } from "lit";

export const McRosterSeatStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    min-height: 0;
    cursor: pointer;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    container-type: size;
  }
  :host([empty]) {
    border: 2px dashed var(--mc-line-ink);
    background: none;
    align-items: center;
    justify-content: center;
  }
  .empty {
    font-family: var(--mc-font-body);
    font-style: italic;
    font-weight: 800;
    font-size: 12px;
    opacity: 0.5;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 40px;
  }
  mc-card-art {
    position: absolute;
    inset: 0;
  }
  .num,
  .team {
    position: absolute;
    top: 8px;
    padding: 4px 7px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .num {
    left: 8px;
    font-family: var(--mc-font-display);
    font-size: 14px;
    letter-spacing: 1px;
    line-height: 1.1;
    padding: 4px 7px;
  }
  .team {
    right: 8px;
    background: var(--mc-fill-red);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
  .foot {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 48px;
    padding: 6px 8px 8px;
    background: var(--mc-fill-card);
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    font-family: var(--mc-font-display);
    font-size: 15px;
    line-height: 1.1;
    letter-spacing: 0.5px;
  }
  .illegal {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
  }
  .deck {
    font-weight: 700;
    font-size: 12px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .aspects {
    font-weight: 800;
    font-size: 9px;
    letter-spacing: 1.2px;
    opacity: 0.5;
  }
  /* A card too short for all three lines keeps the deck name, which tells two decks of a hero apart, and drops the aspects. */
  @container (max-height: 190px) {
    :host([named]) .aspects {
      display: none;
    }
  }
`;
