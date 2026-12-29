import { css } from "lit";

export const McInspectPageStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    container-type: size;
    --strip: 0px;
    /* The browser pans only up and down here (the sheet's text): a sideways finger is a swipe to the next card (#1498). */
    /* Older WebKit drops a pan-y pinch-zoom it cannot read; pan-y alone still leaves the sideways move to the swipe. */
    touch-action: pan-y;
    touch-action: pan-y pinch-zoom;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-void) 90%, transparent);
  }
  /* The panels' felt ground: D08's dot grid. */
  :host([mode="panels"]) .scrim {
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 9%, transparent) 1px, transparent 1px);
    background-size: 8px 8px;
    background-color: color-mix(in srgb, var(--mc-fill-void) 90%, transparent);
  }
  :host([mode="sheet"]) .scrim {
    background: color-mix(in srgb, var(--mc-fill-void) 72%, transparent);
  }
  .stage {
    --card-width: clamp(320px, 52cqh, 480px);
    --rules-width: 460px;
    --pair-gap: clamp(10px, 1.6cqw, 20px);
    position: absolute;
    inset: 0 0 var(--strip) 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: clamp(16px, 3cqh, 40px) clamp(14px, 2cqw, 60px);
    pointer-events: none;
  }
  .pair {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: var(--pair-gap);
    width: 100%;
    /* A definite height, so the picture takes what the words leave and the panel's list scrolls. */
    height: clamp(360px, 82cqh, 760px);
    min-height: 0;
    max-height: calc(100% - 60px);
    pointer-events: none;
  }
  .pair > * {
    pointer-events: auto;
  }
  mc-inspect-card {
    flex: 0 1 var(--card-width);
    min-width: 0;
    max-width: 47%;
  }
  mc-inspect-rules {
    flex: 0 1 var(--rules-width);
    min-width: 0;
  }
  .nav {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    /* As wide as the two panels, so Previous and Next card stand under their outer edges. */
    width: min(100%, calc(min(var(--card-width), 47%) + var(--rules-width) + var(--pair-gap)));
    margin-top: 14px;
  }
  .nav mc-button {
    flex: none;
    width: 140px;
    height: 44px;
    pointer-events: auto;
    --mc-button-size: 12px;
  }
  .hint {
    flex: 1 1 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 4px 8px;
    min-height: 24px;
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    text-align: center;
    color: var(--mc-text-paper);
    opacity: 0.75;
  }
  .glyph {
    position: relative;
    display: inline-block;
    width: 40px;
    height: 18px;
  }
  .sheet-wrap {
    position: absolute;
    inset: 0 0 var(--strip) 0;
    pointer-events: none;
  }
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--strip);
  }
`;
