import { css } from "lit";

/** A column at the side from 900px; under it, the name on top and the pages along the foot, in a thumb's reach. */
export const McAdminShellStyles = css`
  :host {
    display: grid;
    grid-template: "side main" 1fr / 220px minmax(0, 1fr);
    min-height: 100dvh;
    background: var(--mc-fill-paper);
  }
  .skip {
    position: fixed;
    inset: 8px auto auto 8px;
    z-index: 2;
    padding: 12px 16px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-weight: 700;
  }
  .skip:not(:focus) {
    clip-path: inset(50%);
  }
  header {
    grid-area: side;
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 24px 16px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .sticky {
    position: sticky;
    top: 24px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .name {
    margin: 0;
    font-size: 26px;
    letter-spacing: 1.5px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .host {
    margin: 6px 0 0;
    font-family: var(--mc-font-mono);
    font-size: 13px;
    overflow-wrap: anywhere;
    opacity: 0.85;
  }
  main {
    grid-area: main;
    min-width: 0;
    padding: 32px clamp(16px, 3vw, 40px);
    outline: none;
  }
  .offline {
    margin: 0 0 24px;
    padding: 12px 16px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
  }
  .offline:empty {
    display: none;
  }
  .foot {
    display: none;
  }

  @media (max-width: 899px) {
    :host {
      grid-template:
        "side" auto
        "main" 1fr
        "foot" auto / minmax(0, 1fr);
    }
    header {
      padding: 16px;
    }
    .sticky {
      position: static;
    }
    .side {
      display: none;
    }
    main {
      padding: 20px 16px 24px;
    }
    .foot {
      grid-area: foot;
      position: sticky;
      bottom: 0;
      display: block;
      padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
      background: var(--mc-fill-ink);
    }
  }
`;
