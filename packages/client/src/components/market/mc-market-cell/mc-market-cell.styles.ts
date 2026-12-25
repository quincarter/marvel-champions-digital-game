import { css } from "lit";

export const McMarketCellStyles = css`
  /* Only the picture turns: the card's press area stays whole while the stall arrives. */
  @keyframes mc-ware-turn {
    from {
      transform: perspective(400px) rotateY(-90deg);
    }
  }
  :host {
    --thumb: 56px;
    position: relative;
    display: grid;
    grid-template-columns: var(--thumb) minmax(0, 1fr);
    grid-template-areas:
      "thumb head"
      "detail detail";
    column-gap: 12px;
    row-gap: 10px;
    align-items: start;
    padding: 14px;
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([layout="phone"]) {
    --thumb: 60px;
    padding: 12px;
    grid-template-areas:
      "thumb head"
      "thumb detail";
    align-items: start;
  }
  :host([layout="phoneLandscape"]) {
    --thumb: 46px;
    padding: 10px;
    grid-template-areas:
      "thumb head"
      "thumb detail";
  }
  :host([layout="tabletPortrait"]) {
    --thumb: 60px;
  }
  :host([state="dim"]) {
    background: var(--mc-fill-paper);
    border-color: color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    cursor: default;
  }
  :host([state="dim"]) .head,
  :host([state="dim"]) .detail {
    opacity: 0.4;
  }
  :host([state="dim"]) mc-card-art {
    opacity: 0.45;
  }
  :host([state="inCart"]) {
    border: 4px solid var(--mc-line-caution);
    padding: 12px;
  }
  .thumb {
    grid-area: thumb;
    position: relative;
    width: var(--thumb);
    aspect-ratio: 63 / 88;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
    animation: var(--mc-ware-turn, none);
    animation-delay: var(--mc-ware-delay, 0ms);
  }
  .price {
    position: absolute;
    left: -4px;
    bottom: -4px;
    min-width: calc(var(--thumb) / 2 + 8px);
    padding: 3px 4px;
    font-size: 18px;
    text-align: center;
    color: var(--mc-text-paper);
    background: var(--mc-fill-cost);
    border: 1px solid var(--mc-line-ink-on-hue);
  }
  :host([state="dim"]) .price {
    opacity: 0.55;
  }
  .head {
    grid-area: head;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding-right: 4px;
  }
  .kind {
    font-size: var(--mc-small-10);
  }
  .name {
    overflow-wrap: break-word;
  }
  .detail {
    grid-area: detail;
    margin: 0;
    white-space: pre-line;
  }
  .tag {
    position: absolute;
    top: -10px;
    right: 12px;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    line-height: 1.3;
    color: var(--mc-text-paper);
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([state="inCart"]) .tag {
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    border: 1.5px solid var(--mc-line-ink-on-hue);
  }
  :host([layout="phone"]) .tag,
  :host([layout="phoneLandscape"]) .tag {
    top: 8px;
    right: 6px;
  }
  .legend {
    position: absolute;
    left: 8px;
    bottom: calc(100% + 4px);
    z-index: 2;
    display: flex;
    gap: 10px;
    padding: 4px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    pointer-events: none;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .legend .label {
    color: var(--mc-text-paper);
    opacity: 1;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .head,
  .detail,
  .tag {
    pointer-events: none;
  }
`;
