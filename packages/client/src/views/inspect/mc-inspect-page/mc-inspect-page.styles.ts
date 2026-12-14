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
    position: absolute;
    inset: 0 0 var(--strip) 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: clamp(24px, 3cqw, 70px);
    pointer-events: none;
  }
  .pair {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: clamp(10px, 1.8cqw, 26px);
    width: 100%;
    min-height: 0;
    max-height: calc(100% - 24px);
    pointer-events: none;
  }
  .pair > * {
    min-height: min(320px, 100%);
    pointer-events: auto;
  }
  mc-inspect-card {
    flex: 0 1 clamp(400px, 50cqh, 520px);
    min-width: 0;
    max-width: 47%;
  }
  mc-inspect-rules {
    flex: 0 1 440px;
    min-width: 0;
  }
  .hint {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    margin: 0;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--mc-text-paper);
    opacity: 0.6;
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
