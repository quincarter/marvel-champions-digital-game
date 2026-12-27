import { css } from "lit";

export const McDialogStyles = css`
  :host {
    position: absolute;
    inset: 0;
    display: grid;
    /* Both tracks are the host's own box, never the content's: the box (max-height / max-width 100%) and its body
       resolve against them, so a long body scrolls and a wide one shrinks instead of pushing past the screen. */
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    box-sizing: border-box;
    padding: var(--dialog-inset, 24px);
  }
  @container mc-screen (max-width: 600px) {
    :host {
      padding: var(--dialog-inset, 8px);
    }
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(
      in srgb,
      var(--mc-fill-ink) calc(var(--mc-dialog-scrim, 70) * var(--dialog-fade, 1) * 1%),
      transparent
    );
  }
  .box {
    transition: transform 160ms ease-out;
  }
  :host([dragging]) .box {
    transition: none;
  }
  /* The grab handle: a short bar on the box's top edge with a 44px tall touch target, on phone and tablet layouts. */
  .grab {
    display: none;
    position: absolute;
    top: -10px;
    left: 50%;
    width: min(120px, 100%);
    height: 44px;
    transform: translateX(-50%);
    touch-action: none;
    z-index: 1;
  }
  .grab-bar {
    position: absolute;
    top: 16px;
    left: 50%;
    width: 40px;
    height: 6px;
    transform: translateX(-50%);
    border-radius: 3px;
    background: color-mix(in srgb, var(--mc-fill-ink) 50%, transparent);
    border: 1px solid var(--mc-fill-paper);
  }
  @container mc-screen (max-width: 1279px) {
    .grab {
      display: block;
    }
  }
  .box:focus {
    outline: none;
  }
  .box {
    position: relative;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(var(--dialog-width, 520px), 100%);
    max-height: 100%;
    padding: var(--dialog-pad, 16px);
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 4px solid var(--mc-line-ink);
  }
  :host([tone="ink"]) .scrim {
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([tone="ink"]) .box {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border-color: var(--mc-line-paper);
    border-top-color: var(--mc-line-red);
  }
  :host([tall]) .box {
    height: 100%;
  }
  /* The panel frame: a whole menu screen in the dialog's modal (mc-overlay-panel). */
  :host([variant="panel"]) {
    padding: var(--mc-overlay-margin, 16px);
  }
  :host([variant="panel"]) .box {
    box-sizing: border-box;
    width: 100%;
    max-width: var(--mc-overlay-max, var(--dialog-width, 640px));
    height: 100%;
    margin: 0 auto;
    padding: 0;
    gap: 0;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    border: var(--mc-overlay-border, 4px) solid var(--mc-fill-paper);
  }
  /* The slotted bar and body are flex items of the panel and scroll themselves. */
  :host([variant="panel"]) .body {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    scrollbar-gutter: auto;
  }
  :host([variant="panel"]) .footer {
    display: none;
  }
  /* The page's own box-sizing: inherit reads through the slot: it must hand down border-box. */
  :host([variant="panel"]) slot {
    display: contents;
    box-sizing: border-box;
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
  }
  .body {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
  }
  .footer {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
