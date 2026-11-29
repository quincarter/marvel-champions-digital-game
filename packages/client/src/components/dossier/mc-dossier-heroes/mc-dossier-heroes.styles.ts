import { css } from "lit";

export const McDossierHeroesStyles = css`
  :host {
    height: 100%;
    display: grid;
    grid-template-columns: 220px 320px minmax(0, 1fr);
    gap: 16px 24px;
    min-height: 0;
  }
  .switch {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-content: start;
    overflow-y: auto;
  }
  .panel {
    display: contents;
  }
  .art,
  .side {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .art mc-dossier-hero {
    min-height: 100%;
  }
  :host([stacked]) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  :host([stacked]) .switch {
    flex: none;
    flex-direction: row;
    overflow: visible;
  }
  :host([stacked]) .switch > * {
    flex: 1 1 0;
  }
  :host([stacked]) .panel {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    gap: 20px;
    min-height: 0;
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([stacked]) .art,
  :host([stacked]) .side {
    flex: none;
    overflow: visible;
  }
  :host([stacked]) .art mc-dossier-hero {
    min-height: 0;
  }
`;
