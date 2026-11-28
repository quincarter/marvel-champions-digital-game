import { css } from "lit";

export const McSettingsSectionsStyles = css`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 18px;
  }
  mc-segments {
    --segments-width: 420px;
  }
`;
