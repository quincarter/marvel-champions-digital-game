import { css } from "lit";

export const McAdminPageStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 16px;
  }
  .words {
    flex: 1 1 280px;
    min-width: 0;
  }
  h1 {
    margin: 0;
    font-size: 40px;
    letter-spacing: 1.5px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  h1:focus {
    outline: none;
  }
  p {
    margin: 6px 0 0;
    font-size: 15px;
    line-height: 1.4;
    opacity: 0.75;
  }
  @media (max-width: 899px) {
    :host {
      gap: 20px;
    }
    h1 {
      font-size: 32px;
    }
  }
`;
