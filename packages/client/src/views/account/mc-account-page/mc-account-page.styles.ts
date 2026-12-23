import { css } from "lit";

/** The ink bar over a paper body that scrolls natively; the sign-out question covers the whole page. */
export const McAccountPageStyles = css`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-line-ink) 14%, transparent) 1px,
      transparent 1.5px
    );
    background-size: 18px 18px;
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  :host([phone]) {
    --gutter: 16px;
  }
  .bar {
    flex: none;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 16px var(--gutter) var(--gutter);
  }
  /* The games checklist scrolls its own list, so its buttons stay put. */
  .body[data-fill] {
    overflow: hidden;
  }
  mc-account-game-pick {
    flex: 1 1 0;
    min-height: 0;
  }
  @container mc-screen (max-height: 500px) {
    .body[data-fill] {
      padding-top: 8px;
      padding-bottom: 8px;
    }
  }
  .optional {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    max-width: 640px;
  }
  .notice {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    max-width: 640px;
    padding: 12px 14px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    border-radius: var(--mc-radius);
  }
  .notice[data-tone="error"] {
    border-color: var(--mc-line-caution);
  }
  .notice p {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
  }
  .notice .detail {
    font-size: 12px;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
  .notice .code {
    font-family: ui-monospace, monospace;
    font-size: 15px;
    overflow-wrap: anywhere;
    user-select: all;
  }
  .notice .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .notice mc-button {
    --mc-button-min-height: 44px;
    --mc-button-size: 14px;
  }
  .over {
    position: absolute;
    inset: 0;
  }
`;
