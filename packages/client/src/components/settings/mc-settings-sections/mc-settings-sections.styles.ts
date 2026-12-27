import { css } from "lit";

export const McSettingsSectionsStyles = css`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  section {
    display: flex;
    flex-direction: column;
    margin-bottom: 28px;
  }
  mc-section-heading {
    --mc-heading-size: 30px;
    --mc-heading-rule: transparent;
  }
  /* The narrowest phones: a long heading ("Contenido personalizado") stays whole. */
  @container mc-screen (max-width: 500px) {
    mc-section-heading {
      --mc-heading-size: 26px;
    }
  }
  /* The last row of a section has no row under it to be parted from. */
  section > :last-child {
    border-bottom: 0;
  }
  mc-segments {
    --segments-width: 420px;
  }
`;
