import { css } from "lit";

/**
 * The ink bar over a faded picture. The body scrolls natively; its content is one column at most 520px wide (stacked) or a
 * two-column split with "Live now" at the left and the controls, in a column of their own width, at the right.
 */
export const McOnlinePageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  :host([phone]) {
    --gutter: 12px;
  }
  /* The session's title picture under a wash of the page colour, so text over it reads in the light and the dark theme. */
  .backdrop {
    position: absolute;
    inset: 0;
    background: var(--online-backdrop, none) 50% 35% / cover no-repeat;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-paper) 72%, transparent);
  }
  /* The bar keeps its own minimum height and grows when its title drops under the dark mode tab. */
  .bar {
    position: relative;
    flex: none;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    padding: 20px var(--gutter) var(--gutter);
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 16px;
    background: color-mix(in srgb, var(--mc-fill-paper) 96%, transparent);
    border: 2px solid var(--mc-line-ink);
  }
  .live {
    gap: 0;
  }
  .live .lan {
    margin-bottom: 24px;
  }
  .message {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
  }
  /* The quiet way to read what works where: smaller than Host and Join, never disabled. */
  .lan-support {
    align-self: flex-start;
    --chip-size: 13px;
  }
  .elsewhere {
    align-self: flex-start;
    min-width: 200px;
  }
  :host([layout="split"]) .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(380px, 42%, 480px);
    grid-template-areas: "live controls";
    align-items: start;
    gap: calc(var(--gutter) * 1.5);
    max-width: none;
    margin: 0;
  }
  :host([layout="split"]) .controls {
    grid-area: controls;
  }
  :host([layout="split"]) .live {
    grid-area: live;
  }
`;
