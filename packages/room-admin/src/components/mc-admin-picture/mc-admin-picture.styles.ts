import { css } from "lit";

export const McAdminPictureStyles = css`
  :host {
    display: block;
  }
  .row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: 16px;
  }
  .preview {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-sizing: border-box;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    font-weight: 800;
    letter-spacing: 1px;
  }
  .logo {
    width: 72px;
    height: 72px;
    font-size: 24px;
  }
  .background {
    width: 128px;
    height: 72px;
    font-size: 12px;
  }
  .empty {
    background: repeating-linear-gradient(135deg, var(--mc-fill-parchment) 0 8px, var(--mc-fill-paper) 8px 16px);
  }
  img {
    width: 100%;
    height: 100%;
  }
  .logo img {
    object-fit: contain;
  }
  .background img {
    object-fit: cover;
  }
  .words {
    min-width: 0;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .title {
    font-size: 15px;
    font-weight: 800;
  }
  .help {
    margin-top: 2px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  mc-button {
    --mc-button-size: 13px;
    height: 44px;
  }
  .error {
    margin-top: 8px;
    color: var(--mc-text-red);
    font-weight: 700;
  }
  .status {
    margin-top: 8px;
    font-weight: 700;
  }
  .error:empty,
  .status:empty {
    display: none;
  }
  @media (max-width: 479px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
  }
`;
