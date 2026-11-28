import { css } from "lit";

export const McRoomModeTileStyles = css`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
  }
  mc-press-card {
    height: 100%;
    --press-card-pad: 0;
    --press-card-inner-height: 100%;
  }
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--mc-fill-ink);
    overflow: hidden;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  .art img,
  .art .slot {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    object-fit: cover;
    object-position: 50% 30%;
    background: var(--mc-fill-ink);
  }
  .art img + img,
  .art .slot + img,
  .art img + .slot {
    border-left: 3px solid var(--mc-fill-ink);
  }
  /* Ink dots thickening toward the band, the way the comic pages shade a panel's foot. */
  .art::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle, var(--mc-fill-ink) 1.6px, transparent 2.2px) 0 0 / 7px 7px;
    -webkit-mask-image: linear-gradient(to bottom, transparent 55%, #000 100%);
    mask-image: linear-gradient(to bottom, transparent 55%, #000 100%);
    pointer-events: none;
  }
  .vs {
    position: absolute;
    left: 50%;
    top: 40%;
    transform: translate(-50%, -50%) rotate(-8deg);
    z-index: 1;
    font-family: var(--mc-font-display);
    font-size: clamp(16px, 9cqi, 28px);
    color: var(--mc-text-paper);
    -webkit-text-stroke: 4px var(--mc-fill-ink);
    paint-order: stroke fill;
  }
  .band {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 8px 6px 9px;
    background: var(--mc-fill-ink);
    border-top: 4px solid var(--mc-fill-caution);
    color: var(--mc-text-paper);
    text-align: center;
  }
  :host([picked]) .band,
  mc-press-card[selected] .band {
    border-top-color: var(--mc-fill-red);
  }
  .name {
    max-width: 100%;
    font-family: var(--mc-font-display);
    font-size: clamp(16px, 9cqi, 30px);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tagline {
    font-size: 12px;
    font-style: italic;
    line-height: 1.2;
    color: var(--mc-fill-caution);
  }
  @container (max-width: 149px) {
    .tagline {
      display: none;
    }
  }
  .flag {
    position: absolute;
    top: 2px;
    right: 2px;
    padding: 0 7px;
    background: var(--mc-fill-caution);
    border: 2px solid var(--mc-line-ink);
    color: var(--mc-text-ink-on-hue, #000);
    font-family: var(--mc-font-display);
    font-size: 20px;
    line-height: 1.3;
  }
`;
