import { css } from "lit";

/** The finger-sized targets: a touch pointer, or a screen narrower than a desktop's. */
const touchSizes = css`
  .buttons .ctl,
  .go .ctl,
  .link {
    height: 44px;
  }
  .description {
    font-size: 11px;
  }
`;

export const McDecksImportBoxStyles = css`
  .box {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .heading {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .description {
    margin: 0;
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.8;
  }
  .buttons {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  /* The wide rail's rows are 28px by design: the buttons opt out of mc-button's 44px floor, or they grow past their row
     and cover the field below it (#1120). The coarse-pointer rule below makes them 44px again. */
  .buttons .ctl,
  .go .ctl {
    height: 28px;
    --mc-button-min-height: 28px;
  }
  .paste {
    height: 64px;
  }
  .link {
    height: 28px;
  }
  @media (pointer: coarse) {
    ${touchSizes}
  }
  @container mc-screen (max-width: 1279px) {
    ${touchSizes}
  }
`;
