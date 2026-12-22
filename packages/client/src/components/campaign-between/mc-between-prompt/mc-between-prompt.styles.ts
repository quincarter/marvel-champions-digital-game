import { css } from "lit";

export const McBetweenPromptStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    border: 1.5px dashed color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
  }
  :host([mine]) {
    border: 2.5px solid var(--mc-line-caution);
  }
  .hero {
    font-size: 20px;
  }
  .line {
    opacity: 0.8;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px 10px;
    padding-top: 6px;
  }
  .decline {
    align-self: start;
    min-width: 180px;
    height: 44px;
    --mc-button-size: 14px;
  }
  .confirm {
    align-self: stretch;
    height: 48px;
    --mc-button-size: 16px;
  }
  @container mc-screen (min-width: 700px) {
    .confirm {
      align-self: end;
      min-width: 200px;
    }
  }
`;
