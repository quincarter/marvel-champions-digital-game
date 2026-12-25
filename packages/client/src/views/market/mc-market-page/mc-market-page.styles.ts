import { css } from "lit";

/**
 * The page. One tree, four arrangements by `layout`: wide (art | wallets, chips and the list | This visit), an upright tablet (art and
 * the printed line across the top, then the pinned header over the list), a phone (the header pinned over one scrolling column that
 * opens with the intro) and a phone held sideways (a left pane of wallets and chips beside the list). A part a layout does not use is
 * `display: none`, so it is neither drawn nor a focus stop. Layout is flow and grid; the lists scroll natively.
 */
export const McMarketPageStyles = css`
  :host {
    --gutter: 24px;
    display: block;
    width: 100%;
    height: 100%;
  }
  :host([layout="phone"]),
  :host([layout="phoneLandscape"]) {
    --gutter: 16px;
  }
  .main {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: 22% minmax(0, 1fr) 25%;
    gap: 32px;
    padding: 24px var(--gutter) 20px;
  }
  :host([layout="wide"]:not([desktop])) .main {
    grid-template-columns: 26% minmax(0, 1fr) 28%;
  }
  .left {
    display: grid;
    grid-template-rows: auto minmax(60px, 1fr) auto;
    gap: 16px;
    min-height: 0;
  }
  .left.kept {
    grid-template-rows: auto auto minmax(60px, 1fr) auto;
  }
  .stamp {
    justify-self: start;
  }
  /* A down tail reaches over the picture below. */
  .left mc-market-keeper {
    position: relative;
    z-index: 1;
  }
  /*
   * The arrival (#1682): the keeper (0ms, the bubble at 120ms), then the first cards turn over (from 250ms, one every 70ms).
   */
  :host([entering]) {
    --mc-enter-portrait: mc-enter 220ms ease-out both;
    --mc-bubble-pop: mc-bubble-pop 380ms 120ms ease-out both;
    --mc-enter-ware: mc-enter 220ms ease-out both;
    --mc-enter-ware-turn: mc-ware-turn 280ms ease-out both;
  }
  .art {
    min-height: 0;
    position: relative;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    overflow: hidden;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .art-note {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 12px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    opacity: 0.6;
  }
  .mid {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    gap: 22px;
    min-width: 0;
    min-height: 0;
  }
  .shelf {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    padding-right: 6px;
  }
  .right {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .intro {
    display: none;
  }
  .notice {
    flex: none;
    margin: 0;
    padding: 8px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  /* An upright tablet: the art and the line across the top, then the header over the list. */
  :host([layout="tabletPortrait"]) .main {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  :host([layout="tabletPortrait"]) .left {
    grid-template-columns: 27% minmax(0, 1fr);
    grid-template-rows: auto auto;
    grid-template-areas:
      "art stamp"
      "art prompt";
    column-gap: 20px;
    row-gap: 12px;
    flex: none;
  }
  :host([layout="tabletPortrait"]) .left.kept {
    grid-template-rows: auto auto auto;
    grid-template-areas:
      "art stamp"
      "art keeper"
      "art prompt";
  }
  :host([layout="tabletPortrait"]) mc-market-keeper {
    grid-area: keeper;
  }
  :host([layout="tabletPortrait"]) .stamp {
    grid-area: stamp;
  }
  :host([layout="tabletPortrait"]) .art {
    grid-area: art;
  }
  :host([layout="tabletPortrait"]) .prompt {
    grid-area: prompt;
  }
  :host([layout="tabletPortrait"]) .right,
  :host([layout="phone"]) .left,
  :host([layout="phone"]) .right,
  :host([layout="phoneLandscape"]) .left,
  :host([layout="phoneLandscape"]) .right {
    display: none;
  }
  /* A phone: the header pinned over one scrolling column that opens with the intro. */
  :host([layout="phone"]) .main {
    display: flex;
    flex-direction: column;
    padding: 14px var(--gutter) 0;
    gap: 0;
  }
  :host([layout="phone"]) .mid {
    gap: 20px;
  }
  :host([layout="phone"]) .intro {
    display: flex;
    gap: 16px;
    margin-bottom: 28px;
  }
  :host([layout="phone"]) .intro .art.small {
    flex: none;
    width: 84px;
    min-height: 110px;
  }
  .intro-text {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
    min-width: 0;
  }
  /* The keeper's compact row at the head of the list; the intro under it keeps less air. */
  :host([layout="phone"]) .shelf mc-market-keeper {
    flex: none;
    margin-bottom: 8px;
  }
  :host([layout="phoneLandscape"]) .shelf mc-market-keeper {
    margin-bottom: 8px;
  }
  :host([layout="phone"]) .left.kept ~ .mid .intro {
    margin-bottom: 14px;
  }
  /* A phone on its side: wallets and chips in a left pane, the tiers in two columns beside it. */
  :host([layout="phoneLandscape"]) .main {
    grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
    gap: 0;
    padding: 0;
  }
  :host([layout="phoneLandscape"]) .mid {
    display: contents;
  }
  :host([layout="phoneLandscape"]) mc-market-header {
    grid-column: 1;
  }
  :host([layout="phoneLandscape"]) .shelf {
    grid-column: 2;
    padding: 14px var(--gutter) 14px 16px;
  }
`;
