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
  /* The layout picker's row, worded as the page's other rows (\@mc/ui's PageRowStyles). */
  .layouts {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 12px 0;
    font-family: var(--mc-font-body);
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  .layouts .title {
    font-size: 16px;
    font-weight: 800;
    line-height: 1.25;
  }
  .layouts .detail {
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    opacity: 0.85;
  }
  .layouts mc-layout-picker {
    margin-top: 5px;
    max-width: 600px;
  }
  mc-segments {
    --segments-width: 420px;
  }
`;
