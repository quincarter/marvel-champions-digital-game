import { css } from "lit";

export const McAdminGateStyles = css`
  :host {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100dvh;
    padding: 24px 16px;
    background: var(--mc-fill-ink);
  }
  main {
    display: flex;
    flex-direction: column;
    gap: 20px;
    width: 100%;
    max-width: 440px;
    padding: 32px;
    background: var(--mc-fill-paper);
  }
  :host([wide]) main {
    max-width: 620px;
  }
  h1:focus {
    outline: none;
  }
  .host {
    margin: 0;
    font-family: var(--mc-font-mono);
    font-size: 13px;
    overflow-wrap: anywhere;
    opacity: 0.75;
  }
  h1 {
    margin: 0;
    font-size: 36px;
    letter-spacing: 1.5px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .intro {
    margin: 8px 0 0;
    font-size: 15px;
    line-height: 1.45;
  }
  @media (max-width: 440px) {
    main {
      padding: 24px 20px;
    }
  }
`;
