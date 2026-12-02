import { css } from "lit";

/**
 * The card's size comes from its parent: `flat` takes `--cell-width`, `--art-height` and `--caption-height`; `boxed` fills
 * its slot (the picture takes what the caption and the controls leave). `--pool-title-size`, `--pool-line-size` and
 * `--pool-line-clamp` size the words.
 */
export const McPoolCardStyles = css`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-ink);
    -webkit-tap-highlight-color: transparent;
  }
  :host([variant="flat"]) {
    width: var(--cell-width, 150px);
  }
  :host([variant="boxed"]) {
    height: 100%;
  }
  .frame {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  :host([variant="flat"]) .frame {
    outline: 2px solid transparent;
    outline-offset: -1px;
  }
  :host([variant="flat"][held]) .frame {
    outline: 3px solid var(--mc-line-red);
  }
  :host([variant="boxed"]) .frame {
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
  :host([variant="boxed"][held]) .frame {
    border: 4px solid var(--mc-fill-red);
  }
  /* Another aspect's card, found by a search: dimmed and dashed, so it reads without colour. */
  :host([dimmed]) .frame {
    border-style: dashed;
  }
  :host([dimmed]) .face {
    opacity: 0.55;
  }
  .face {
    display: flex;
    flex-direction: column;
    cursor: pointer;
  }
  :host([variant="boxed"]) .face {
    flex: 1 1 auto;
    min-height: 0;
  }
  .art {
    position: relative;
    background: var(--mc-fill-parchment);
  }
  :host([variant="flat"]) .art {
    flex: none;
    height: var(--art-height, 210px);
  }
  :host([variant="boxed"]) .art {
    flex: 1 1 auto;
    min-height: 0;
    padding: 3px;
    background: none;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
  }
  /* A disc right over the printed cost (the scan's top-left corner), in the card's aspect colour when the screen gives
     one: it repeats the number large enough to read at phone sizes instead of a box beside it. */
  .cost {
    position: absolute;
    top: 3%;
    left: 3%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    width: max(24px, 15%);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--mc-cost-fill, var(--mc-fill-ink));
    color: var(--mc-cost-ink, var(--mc-text-paper));
    border: 2px solid var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 15px;
    font-weight: 800;
    line-height: 1;
    text-align: center;
  }
  .caption {
    flex: none;
    height: var(--caption-height, 46px);
    padding: 4px 2px 0;
    overflow: hidden;
  }
  :host([variant="boxed"]) .caption {
    padding: 2px 6px 0;
  }
  .title {
    font-weight: 800;
    font-size: var(--pool-title-size, 12px);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([variant="boxed"]) .title {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: 1px;
    text-transform: uppercase;
    font-size: var(--pool-title-size, var(--mc-small-11, 11px));
  }
  .line {
    margin-top: 2px;
    font-weight: 700;
    font-size: var(--pool-line-size, var(--mc-small-9, 9px));
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.2;
    opacity: 0.75;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--pool-line-clamp, 2);
    line-clamp: var(--pool-line-clamp, 2);
  }
  :host([variant="boxed"]) .line {
    opacity: 0.5;
  }
  :host([variant="boxed"]) .line.strong {
    opacity: 0.6;
  }
  /* The deck variant: an ink box with a header (pip, name, type), the scan, a strip of rules and a copies badge. */
  :host([variant="deck"]) {
    height: 100%;
  }
  :host([variant="deck"]) .frame {
    background: var(--mc-fill-card);
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
    overflow: hidden;
  }
  :host([variant="deck"]) .face {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
  }
  .top {
    display: flex;
    height: 46px;
    flex: none;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .pip {
    flex: none;
    width: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 13px;
    color: var(--mc-cost-ink, var(--mc-text-paper));
    background: var(--mc-cost-fill, var(--mc-fill-ink));
  }
  .who {
    min-width: 0;
    padding: 2px 32px 0 6px;
  }
  :host([variant="deck"]) .title {
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 12px;
    line-height: 1.1;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  :host([variant="deck"]) .line {
    margin-top: 0;
    display: block;
    white-space: nowrap;
    text-overflow: ellipsis;
    letter-spacing: 1.2px;
    font-weight: 800;
    opacity: 0.6;
  }
  :host([variant="deck"]) .art {
    flex: 1;
    min-height: 0;
    margin: 2px;
    padding: 0;
    background: none;
  }
  .rules {
    flex: none;
    height: 34px;
    padding: 4px 6px 0;
    border-top: 2px solid var(--mc-line-ink);
    font-size: var(--mc-small-9, 9px);
    line-height: 1.25;
    opacity: 0.75;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  :host(:not([variant="deck"])) .rules,
  :host(:not([variant="deck"])) .top {
    display: none;
  }
  :host([variant="deck"]) .count {
    top: 0;
    right: 0;
    padding: 2px 5px;
    font-size: var(--mc-small-10, 10px);
    background: var(--mc-fill-heal);
  }
  .count {
    position: absolute;
    top: 4px;
    right: 4px;
    padding: 2px 6px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: 12px;
  }
`;
