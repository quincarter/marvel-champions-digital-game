import { css } from "lit";

export const McDossierHeroStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .art {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 240px;
    max-height: 420px;
    background: var(--mc-fill-void);
    border: 2px solid var(--mc-line-ink);
  }
  mc-card-art {
    flex: 1 1 0;
    min-height: 0;
  }
  .bubble {
    position: absolute;
    top: 10px;
    left: 10px;
    max-width: min(280px, calc(100% - 20px));
    margin: 0;
    padding: 8px 10px;
    font-weight: 800;
    font-style: italic;
    font-size: var(--mc-small-12);
    line-height: 1.3;
    background: var(--mc-fill-card);
    color: var(--mc-text-card);
    border: 2px solid var(--mc-line-ink);
    box-shadow: 3px 3px 0 var(--mc-fill-red);
  }
  .band {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 10px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .name {
    font-size: 16px;
  }
  .subtitle {
    font-size: var(--mc-small-9);
    opacity: 0.6;
  }
  .boxes {
    display: flex;
    gap: 6px;
  }
  .issue {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-height: 44px;
    padding: 4px 2px;
    background: var(--mc-fill-card);
    color: var(--mc-text-card);
    border: 2px solid var(--mc-line-ink);
  }
  .number {
    font-size: 14px;
  }
  .word {
    font-size: var(--mc-small-9);
    text-align: center;
  }
  .issue[data-state="won"] {
    border-color: var(--mc-line-heal);
  }
  .issue[data-state="won"] .word {
    color: var(--mc-text-heal);
  }
  .issue[data-state="lost"],
  .issue[data-state="next"] {
    border-color: var(--mc-line-red);
  }
  .issue[data-state="lost"] .word,
  .issue[data-state="next"] .word {
    color: var(--mc-text-red);
  }
  .issue[data-state="sealed"] {
    opacity: 0.3;
  }
`;
