import { css } from "lit";

/**
 * The page, on the ink ground. Wide: the story panel on the left (a dashed rule between), then the heroes' columns scrolling over the
 * ink action bar. A phone: the stamp on top, then one column that scrolls the story and the columns together, and the bar.
 */
export const McAftermathPageStyles = css`
  :host {
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  :host([phone]) {
    --action-height: 72px;
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  .main {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: min(645px, 44.8%) minmax(0, 1fr);
  }
  .story {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding-top: 70px;
    border-right: 1px dashed color-mix(in srgb, var(--mc-text-paper) 15%, transparent);
  }
  .story mc-aftermath-story {
    flex: 1 1 0;
    min-height: 0;
  }
  .right {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .scroll {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .inline-story {
    display: none;
  }
  .content {
    padding: 24px;
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 24px;
    align-items: start;
  }
  .nothing {
    margin: 0;
    font-size: var(--mc-small-12);
  }
  .stamp {
    position: absolute;
    top: 16px;
    left: 16px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .status {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    margin: auto;
    padding: 24px;
    text-align: center;
  }
  .status p {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.85;
  }
  .status-actions {
    display: flex;
    gap: 10px;
  }
  mc-aftermath-comic {
    position: relative;
  }
  :host([phone]) .main {
    display: block;
    padding-top: 62px;
  }
  :host([phone]) .main,
  :host([phone]) .right {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
  }
  :host([phone]) .story {
    display: none;
  }
  :host([phone]) .inline-story {
    display: flex;
    min-height: 110px;
    margin-bottom: 10px;
  }
  :host([phone]) .content {
    padding: 16px;
  }
  :host([phone]) .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }
`;
