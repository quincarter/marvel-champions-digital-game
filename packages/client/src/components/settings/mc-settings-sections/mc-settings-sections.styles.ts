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
  /* Phones: a long heading ("Contenido personalizado") stays whole. */
  @container mc-screen (max-width: 500px) {
    mc-section-heading {
      --mc-heading-size: 26px;
    }
  }
  @container mc-screen (max-width: 340px) {
    mc-section-heading {
      --mc-heading-size: 23px;
    }
  }
  /* A choice with a download under it: the offer carries the hairline for both. */
  mc-segments[data-offer] {
    border-bottom: 0;
    padding-bottom: 8px;
  }
  /* The last row of a section has no row under it to be parted from. */
  section > :last-child {
    border-bottom: 0;
  }
`;
