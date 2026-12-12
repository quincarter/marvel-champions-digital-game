import { css } from "lit";

/**
 * A flex column: the head (pictures, then the title block, with the text under the title on a wide screen), then the text
 * (a phone, or a pack with no pictures) and the gallery, all at their natural height in the one scroller, then the status
 * line and the buttons.
 * The gutters are the screen's: 24px, 16 on a phone. The pictures are as tall as 45% of what is left of the page, 200px at
 * most; the host is a size container so that share is a unit (cqh), not arithmetic.
 */
export const McPackDetailStyles = css`
  :host {
    display: block;
    container-type: size;
    min-height: 0;
  }
  .page {
    --mc-face-h: clamp(110px, calc((100cqh - 150px) * 0.45), 200px);
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    padding: 14px 24px 24px;
  }
  :host([size="phone"]) .page {
    --mc-face-h: 124px;
    padding: 14px 16px 16px;
  }
  :host([square]) .page {
    --mc-face-h: 112px;
  }
  :host([square][size="phone"]) .page {
    --mc-face-h: 72px;
  }
  /* Everything above the status line: one native scroller, so what does not fit scrolls and the buttons stay in view. */
  .scroll {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }
  .head {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(150px, 1fr);
    gap: 14px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  mc-pack-title {
    flex: none;
  }
  /* The text and the gallery take their natural height: the page is the one scroller, so a swipe never lands in a nested list. */
  .scroll > mc-pack-text,
  .side mc-pack-text,
  mc-pack-gallery,
  mc-pack-links,
  mc-pack-web-links,
  mc-pack-status,
  mc-pack-actions {
    flex: none;
  }
`;
