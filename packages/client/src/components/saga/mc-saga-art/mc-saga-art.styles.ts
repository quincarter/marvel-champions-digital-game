import { css } from "lit";

export const McSagaArtStyles = css`
  :host {
    position: relative;
    display: block;
    overflow: hidden;
    background: var(--mc-fill-ink);
    container-type: size;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .glyph {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--mc-font-display);
    font-size: 50cqmin;
    line-height: 1;
    color: var(--mc-text-paper);
    opacity: 0.18;
  }
  .tag {
    position: absolute;
    left: 0;
    top: 0;
    padding: 6px 10px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1px;
    line-height: 1.2;
  }
  .stamps {
    position: absolute;
    right: 24px;
    top: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .stamp {
    padding: 4px 10px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    white-space: nowrap;
    transform: rotate(8deg);
  }
  .stamp.done {
    font-size: 26px;
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  .stamp.adjusted {
    font-size: 21px;
    margin-left: 12px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  :host([compact]) .stamp.done {
    font-size: 18px;
  }
  :host([compact]) .stamp.adjusted {
    font-size: 15px;
  }
`;
