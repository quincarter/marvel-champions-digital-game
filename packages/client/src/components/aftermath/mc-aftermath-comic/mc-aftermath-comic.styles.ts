import { css } from "lit";

export const McAftermathComicStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--mc-fill-ink);
  }
  .head {
    flex: none;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding: 14px 24px 12px;
  }
  :host([phone]) .head {
    padding: 14px 16px 12px;
  }
  .titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .title {
    font-size: 28px;
  }
  :host([phone]) .title {
    font-size: 20px;
  }
  .credit,
  .counter {
    opacity: 0.6;
  }
  .counter {
    flex: none;
    letter-spacing: 1px;
  }
  .stage {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    place-items: center;
    cursor: pointer;
    background: var(--mc-fill-void);
    overflow: hidden;
  }
  .frame {
    aspect-ratio: var(--region-ratio, 1);
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: 100%;
    background-image: var(--bg-image);
    background-repeat: no-repeat;
    background-size: var(--bg-width) var(--bg-height);
    background-position: var(--bg-x) var(--bg-y);
  }
  .tags {
    position: absolute;
    top: 12px;
    left: 12px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .tags mc-stamp[data-each] {
    --stamp-outline: var(--mc-fill-heal);
  }
  .words {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 560px;
  }
  .caption,
  .line {
    margin: 0;
    padding: 8px 12px;
    font-weight: 700;
    font-size: 14px;
    line-height: 1.35;
    background: var(--mc-fill-card);
    color: var(--mc-text-card);
    border: 2px solid var(--mc-line-ink);
  }
  .caption {
    font-style: italic;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  .speaker {
    display: block;
    margin-bottom: 2px;
    color: inherit;
    opacity: 0.6;
  }
  .dots {
    flex: none;
    display: flex;
    justify-content: center;
    gap: 10px;
    padding: 7px 0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--mc-fill-paper);
    opacity: 0.3;
  }
  .dot[data-on] {
    background: var(--mc-fill-red);
    opacity: 1;
  }
  .bar {
    flex: none;
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: flex-end;
    height: 88px;
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  :host([phone]) .bar {
    height: 68px;
    padding: 0 12px;
  }
  .back {
    flex: 0 0 110px;
    height: 62px;
  }
  :host([phone]) .back {
    flex-basis: 64px;
  }
  .next {
    flex: 0 1 425px;
    min-width: 0;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .next {
    flex: 1 1 0;
  }
`;
